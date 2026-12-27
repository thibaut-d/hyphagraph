from fastapi import APIRouter, Depends, Query, Response
from pydantic import TypeAdapter

from app.api.inference_dependencies import (
    InferenceScopeQuery,
    get_inference_scope_query,
    get_inference_service,
)
from app.api.service_dependencies import get_entity_service
from app.dependencies.auth import get_current_user
from app.llm.client import get_llm_provider, is_llm_available
from app.schemas.inference import (
    ClaimInference,
    DomainReadingRead,
    EntityAISynthesisRead,
    EntityAISynthesisRequest,
    GraphEvidenceRead,
    InferenceDetailRead,
    InferenceRead,
    TopicGraphRead,
)
from app.services.entity_ai_synthesis_service import EntityAISynthesisService
from app.services.entity_service import EntityService
from app.services.inference.graph_projection import graph_evidence, graph_overview
from app.services.inference.response_cache import READINGS, graph_stamp, reading_key
from app.services.inference_service import InferenceService
from app.utils.errors import LLMServiceUnavailableException

router = APIRouter()

_ADAPTERS = {
    "inference": TypeAdapter(InferenceRead),
    "rollups": TypeAdapter(list[ClaimInference]),
    "domains": TypeAdapter(DomainReadingRead),
    "detail": TypeAdapter(InferenceDetailRead),
}


async def _reading_bytes(kind: str, entity_id, scope_filter, stamp: int | None, compute) -> bytes:
    """The serialized reading, from the cache while the graph is unchanged
    (services/inference/response_cache.py)."""
    key = reading_key(kind, entity_id, scope_filter)
    body = READINGS.get(key, stamp)
    if body is None:
        result = await compute()
        body = _ADAPTERS[kind].dump_json(result, by_alias=True)
        READINGS.put(key, stamp, body, reading=result if kind == "inference" else None)
    return body


async def _reading(kind: str, entity_id, scope_filter, service: InferenceService, compute) -> Response:
    body = await _reading_bytes(kind, entity_id, scope_filter, await graph_stamp(service.db), compute)
    return Response(content=body, media_type="application/json")


@router.get("/entity/{entity_ref}", response_model=InferenceRead)
async def infer_entity(
    entity_ref: str,
    query: InferenceScopeQuery = Depends(get_inference_scope_query),
    entity_service: EntityService = Depends(get_entity_service),
    service: InferenceService = Depends(get_inference_service),
):
    """
    Compute inferences for an entity, optionally filtered by scope.

    Args:
        entity_id: Entity to compute inferences for
        scope: Optional JSON string of scope attributes to filter by.
               Only relations matching ALL specified scope attributes will be included.
               Example: ?scope={"population":"adults"}

    Returns:
        Inference results including grouped relations and computed scores

    Examples:
        GET /inferences/entity/{id}
            → All relations, no filtering

        GET /inferences/entity/{id}?scope={"population":"adults"}
            → Only relations for adults population

        GET /inferences/entity/{id}?scope={"population":"adults","condition":"chronic_pain"}
            → Only relations for adults with chronic pain
    """
    entity_id = await entity_service.resolve_ref_to_id(entity_ref)
    return await _reading("inference", entity_id, query.scope_filter, service,
                          lambda: service.infer_for_entity(entity_id, scope_filter=query.scope_filter))


@router.get("/entity/{entity_ref}/graph", response_model=TopicGraphRead)
async def topic_graph(
    entity_ref: str,
    query: InferenceScopeQuery = Depends(get_inference_scope_query),
    entity_service: EntityService = Depends(get_entity_service),
    service: InferenceService = Depends(get_inference_service),
):
    """Claim groups, role membership, warnings and verifiable study anchors."""
    entity_id = await entity_service.resolve_ref_to_id(entity_ref)
    scope = query.scope_filter
    stamp = await graph_stamp(service.db)
    key = reading_key("graph", entity_id, scope)
    body = READINGS.get(key, stamp)
    if body is None:
        full = await _reading_bytes(
            "inference", entity_id, scope, stamp,
            lambda: service.infer_for_entity(entity_id, scope_filter=scope),
        )

        def store_index(index: bytes) -> None:
            READINGS.put(reading_key("graph_ranges", entity_id, scope), stamp, index)

        body = graph_overview(full, store_index=store_index if stamp is not None else None)
        READINGS.put(key, stamp, body)
    return Response(content=body, media_type="application/json")


@router.get("/entity/{entity_ref}/graph/evidence", response_model=GraphEvidenceRead)
async def topic_evidence(
    entity_ref: str,
    snapshot: str = Query(pattern="^[a-f0-9]{64}$"),
    claim: list[str] = Query(min_length=1, max_length=2),
    query: InferenceScopeQuery = Depends(get_inference_scope_query),
    entity_service: EntityService = Depends(get_entity_service),
    service: InferenceService = Depends(get_inference_service),
):
    """Fetch complete records for the selected group and optional connected group."""
    entity_id = await entity_service.resolve_ref_to_id(entity_ref)
    scope = query.scope_filter
    stamp = await graph_stamp(service.db)
    full = await _reading_bytes(
        "inference", entity_id, scope, stamp,
        lambda: service.infer_for_entity(entity_id, scope_filter=scope),
    )
    index = READINGS.get(reading_key("graph_ranges", entity_id, scope), stamp)
    body = graph_evidence(full, snapshot, claim, index=index)
    return Response(content=body, media_type="application/json")


@router.get("/entity/{entity_ref}/rollups", response_model=list[ClaimInference])
async def infer_entity_rollups(
    entity_ref: str,
    query: InferenceScopeQuery = Depends(get_inference_scope_query),
    entity_service: EntityService = Depends(get_entity_service),
    service: InferenceService = Depends(get_inference_service),
):
    """The entity read with its subtypes and subgroups (claims summed with a per-part
    breakdown). Separate from /entity/{ref}: it reads every subtype's relations, so the
    entity page loads it after the main reading."""
    entity_id = await entity_service.resolve_ref_to_id(entity_ref)
    return await _reading("rollups", entity_id, query.scope_filter, service,
                          lambda: service.rollups_for_entity(entity_id, scope_filter=query.scope_filter))


@router.get("/entity/{entity_ref}/domains", response_model=DomainReadingRead)
async def infer_entity_domains(
    entity_ref: str,
    query: InferenceScopeQuery = Depends(get_inference_scope_query),
    entity_service: EntityService = Depends(get_entity_service),
    service: InferenceService = Depends(get_inference_service),
):
    """Treatment findings read by outcome domain (pain, sleep, fatigue...): one vote per
    study and domain, a breakdown per outcome, composites listed apart. Loaded after the
    main reading."""
    entity_id = await entity_service.resolve_ref_to_id(entity_ref)
    return await _reading("domains", entity_id, query.scope_filter, service,
                          lambda: service.domains_for_entity(entity_id, scope_filter=query.scope_filter))


@router.get("/entity/{entity_ref}/detail", response_model=InferenceDetailRead)
async def infer_entity_detail(
    entity_ref: str,
    query: InferenceScopeQuery = Depends(get_inference_scope_query),
    entity_service: EntityService = Depends(get_entity_service),
    service: InferenceService = Depends(get_inference_service),
):
    """Get a screen-oriented inference detail payload for evidence and synthesis views."""
    entity_id = await entity_service.resolve_ref_to_id(entity_ref)
    return await _reading("detail", entity_id, query.scope_filter, service,
                          lambda: service.get_detail_for_entity(entity_id, scope_filter=query.scope_filter))


@router.post("/entity/{entity_ref}/ai-synthesis", response_model=EntityAISynthesisRead)
async def generate_entity_ai_synthesis(
    entity_ref: str,
    payload: EntityAISynthesisRequest,
    _user=Depends(get_current_user),
    entity_service: EntityService = Depends(get_entity_service),
    service: InferenceService = Depends(get_inference_service),
):
    """
    Generate an on-demand, non-authoritative AI synthesis for an entity.

    This endpoint intentionally performs no work on page load. Callers must
    invoke it explicitly from a user action because it may use a paid LLM API.
    """
    if not is_llm_available():
        raise LLMServiceUnavailableException(
            details="LLM service is not configured. Please set ANTHROPIC_API_KEY or OPENAI_API_KEY."
        )

    entity = await entity_service.get_by_ref(entity_ref)
    inference = await service.get_detail_for_entity(
        entity.id,
        scope_filter=payload.scope_filter,
    )
    synthesis_service = EntityAISynthesisService(llm_provider=get_llm_provider())
    return await synthesis_service.generate(
        entity=entity,
        inference=inference,
        user_language=payload.user_language,
    )
