"""
Explainability API endpoints.

Provides detailed explanations of computed inferences,
allowing users to trace inference scores back to source documents.
"""

import json
import logging

from fastapi import APIRouter, Depends, Response
from pydantic import TypeAdapter

from app.api.inference_dependencies import (
    InferenceScopeQuery,
    get_explanation_service,
    get_inference_scope_query,
)
from app.api.service_dependencies import get_entity_service
from app.schemas.explanation import ExplanationRead
from app.schemas.trial_evidence import PMID, TrialExplanation
from app.services.entity_service import EntityService
from app.services.explanation_service import ExplanationService
from app.services.inference.response_cache import READINGS, graph_stamp
from app.services.trial_evidence import get_trial_explanation
from app.utils.errors import AppException, ErrorCode

logger = logging.getLogger(__name__)

router = APIRouter()

_EXPLANATION = TypeAdapter(ExplanationRead)


@router.get("/trials/{pmid}", response_model=TrialExplanation | None)
def explain_trial_report(pmid: PMID) -> TrialExplanation | None:
    """Published observations and provisional checks, or null for an unindexed publication."""
    return get_trial_explanation(pmid)


@router.get("/claim/{entity_ref}/{claim_id}", response_model=ExplanationRead)
async def explain_claim(
    entity_ref: str,
    claim_id: str,
    query: InferenceScopeQuery = Depends(get_inference_scope_query),
    entity_service: EntityService = Depends(get_entity_service),
    service: ExplanationService = Depends(get_explanation_service),
):
    """
    Explain why a claim (e.g. ssris treats pain in fibromyalgia) has its score.

    Shows the summary, the confidence breakdown, the sources that disagree, and the
    chain claim → relations → sources with each relation's share of the score.
    Traceability in two clicks: entity page → "Explain" on a claim → source.

    Args:
        entity_ref: Entity (id or slug) taking part in the claim
        claim_id: Claim id from the entity's claim_inferences
        scope: Optional JSON scope filter (same as the inference API)

    Raises:
        404: The entity takes part in no claim with this id
    """
    entity_id = await entity_service.resolve_ref_to_id(entity_ref)
    context = {"entity_id": str(entity_id), "claim_id": claim_id}
    # Same cache as the readings: an explanation depends only on the graph.
    key = ("explain", str(entity_id), claim_id,
           json.dumps(query.scope_filter, sort_keys=True, default=str))
    stamp = await graph_stamp(service.db)
    body = READINGS.get(key, stamp)
    if body is not None:
        return Response(content=body, media_type="application/json")
    selection = (
        READINGS.direct_claim(entity_id, claim_id, stamp) if query.scope_filter is None else None
    )
    try:
        explanation = await service.explain_claim(
            entity_id, claim_id, query.scope_filter, selection=selection
        )
    except ValueError:
        raise AppException(
            status_code=404,
            error_code=ErrorCode.NOT_FOUND,
            message="Claim not found for this entity",
            context=context,
        )
    except AppException:
        raise
    except Exception:
        logger.exception("Failed to generate explanation for entity %s claim %s", entity_id, claim_id)
        raise AppException(
            status_code=500,
            error_code=ErrorCode.INTERNAL_SERVER_ERROR,
            message="Failed to generate explanation",
            context=context,
        )
    body = _EXPLANATION.dump_json(explanation, by_alias=True)
    READINGS.put(key, stamp, body)
    return Response(content=body, media_type="application/json")
