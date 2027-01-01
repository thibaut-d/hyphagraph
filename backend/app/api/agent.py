"""AlgiaGraph for a visitor's own AI assistant (public, read-only). Guide at /api/agent."""
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel

from app.api.service_dependencies import get_agent_service
from app.schemas.agent import ConceptsRead
from app.services.agent.render import claim_markdown, dossier_markdown, guide, study_markdown
from app.services.agent.service import AgentService, Format
from app.utils.rate_limit import AGENT_READS, AGENT_SCOPE, limiter

router = APIRouter()

Service = Annotated[AgentService, Depends(get_agent_service)]
Question = Annotated[str, Query(min_length=2, max_length=500, description="The question, in French or English")]
Lang = Annotated[Literal["fr", "en"], Query()]
Page = Annotated[int, Query(ge=1)]
Version = Annotated[int | None, Query(description="Set by the next-page links")]
Fmt = Annotated[Format, Query(alias="format", description="md or json, same structure")]


def _answer(request: Request, body: str, media_type: str) -> Response:
    content = body.encode()
    if request.method == "HEAD":
        return Response(media_type=media_type, headers={"content-length": str(len(content))})
    return Response(content, media_type=media_type)


def _read(request: Request, value: BaseModel, render, fmt: Format) -> Response:
    if fmt == "json":
        return _answer(request, value.model_dump_json(), "application/json")
    return _answer(request, render(value), "text/markdown")


@router.head("", include_in_schema=False)
@router.get("")
@limiter.shared_limit(AGENT_READS, scope=AGENT_SCOPE)
async def read_guide(request: Request, lang: Lang = "fr"):
    """How to read AlgiaGraph and how to quote it."""
    return _answer(request, guide(lang), "text/markdown")


@router.get("/concepts", response_model=ConceptsRead)
@limiter.shared_limit(AGENT_READS, scope=AGENT_SCOPE)
async def read_concepts(request: Request, service: Service, q: Question, lang: Lang = "fr"):
    """The concepts a question names, for the preview of the chat page."""
    return await service.concepts(q, lang)


@router.head("/dossier", include_in_schema=False)
@router.get("/dossier")
@limiter.shared_limit(AGENT_READS, scope=AGENT_SCOPE)
async def read_dossier(
    request: Request, service: Service, q: Question,
    lang: Lang = "fr", fmt: Fmt = "md", page: Page = 1, version: Version = None,
):
    """What the base holds on a question: recognised concepts, claims, disagreements."""
    return _read(request, await service.dossier(q, lang, page, fmt, version), dossier_markdown, fmt)


@router.head("/claims/{entity_ref}/{claim_id}", include_in_schema=False)
@router.get("/claims/{entity_ref}/{claim_id}")
@limiter.shared_limit(AGENT_READS, scope=AGENT_SCOPE)
async def read_claim(
    request: Request, service: Service, entity_ref: str, claim_id: str,
    lang: Lang = "fr", fmt: Fmt = "md", page: Page = 1, version: Version = None,
):
    """Every recorded result behind a claim, for and against."""
    return _read(request, await service.claim(entity_ref, claim_id, lang, page, fmt, version), claim_markdown, fmt)


@router.head("/studies/{source_id}", include_in_schema=False)
@router.get("/studies/{source_id}")
@limiter.shared_limit(AGENT_READS, scope=AGENT_SCOPE)
async def read_study(
    request: Request, service: Service, source_id: UUID,
    lang: Lang = "fr", fmt: Fmt = "md", page: Page = 1, version: Version = None,
):
    """A study and the results recorded from it."""
    return _read(request, await service.study(source_id, lang, page, fmt, version), study_markdown, fmt)
