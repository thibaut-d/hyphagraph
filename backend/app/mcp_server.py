"""
AlgiaGraph as an MCP server at /api/mcp: the texts of /api/agent, without copying a prompt.

Public and read-only. main.py adds its route and runs its session manager.
"""
import logging
from collections.abc import Awaitable, Callable
from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import UUID

from limits import parse
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import ToolAnnotations
from pydantic import Field
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route
from starlette.types import ASGIApp, Receive, Scope, Send

from app.config import settings
from app.database import AsyncSessionLocal
from app.services.agent.render import claim_markdown, dossier_markdown, guide, study_markdown
from app.services.agent.service import AgentService
from app.utils.errors import AppException
from app.utils.rate_limit import AGENT_READS, AGENT_SCOPE, limiter, rate_limit_key

logger = logging.getLogger(__name__)

PATH = "/api/mcp"
CALLS = parse(AGENT_READS)

Lang = Annotated[Literal["fr", "en"], Field(description="Language of the answer")]
Page = Annotated[int, Field(ge=1, description="Page, when the previous answer announces a next one")]
Version = Annotated[int | None, Field(description="The version in the next-page link, if any")]

mcp = MCPServer("AlgiaGraph", instructions=guide("en"))


async def _answer(read: Callable[[AgentService], Awaitable[str]]) -> str:
    try:
        async with AsyncSessionLocal() as db:
            return await read(AgentService(db))
    except AppException as error:
        if error.status_code >= 500:
            raise
        raise ToolError(error.error_detail.message) from error
    except Exception as error:
        logger.exception("MCP tool failed")
        raise ToolError("AlgiaGraph failed to answer. This does not mean that data is missing.") from error


def _tool(title: str):
    return mcp.tool(
        title=title, structured_output=False,
        annotations=ToolAnnotations(title=title, read_only_hint=True, open_world_hint=False),
    )


@_tool("Search AlgiaGraph")
async def dossier(
    question: Annotated[str, Field(min_length=2, max_length=500, description="Question or concept names, in French or English")],
    lang: Lang = "fr", page: Page = 1, version: Version = None,
) -> str:
    """What AlgiaGraph holds on a question about pain: the concepts it recognised, the claims
    joining them with their results for and against, and links to the studies. Start here."""
    async def read(service: AgentService) -> str:
        return dossier_markdown(await service.dossier(question, lang, page, version=version))

    return await _answer(read)


@_tool("Read the results behind a claim")
async def claim(
    entity: Annotated[str, Field(description="Concept slug, as in the claim link: duloxetine")],
    claim_id: Annotated[str, Field(description="Claim identifier, as in the claim link")],
    lang: Lang = "fr", page: Page = 1, version: Version = None,
) -> str:
    """Every recorded result behind a claim, opposing ones first, with its study and population."""
    async def read(service: AgentService) -> str:
        return claim_markdown(await service.claim(entity, claim_id, lang, page, version=version))

    return await _answer(read)


@_tool("Read a study")
async def study(
    source_id: Annotated[UUID, Field(description="Study identifier, as in the study link")],
    lang: Lang = "fr", page: Page = 1, version: Version = None,
) -> str:
    """A study and all the results recorded from it, with the located passages."""
    async def read(service: AgentService) -> str:
        return study_markdown(await service.study(source_id, lang, page, version=version))

    return await _answer(read)


class _Limited:
    """The allowance shared with /api/agent, for an address that is not one of them."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if limiter.enabled and not limiter.limiter.hit(CALLS, rate_limit_key(Request(scope)), AGENT_SCOPE):
            await JSONResponse({"error": "Too many calls. Try again in a minute."}, 429)(scope, receive, send)
            return
        await self.app(scope, receive, send)


def routes() -> list[Route]:
    """Added to the application rather than mounted: a mount would redirect to /api/mcp/."""
    site = urlsplit(settings.FRONTEND_URL)
    app = mcp.streamable_http_app(
        streamable_http_path=PATH, stateless_http=True, json_response=True,
        transport_security=TransportSecuritySettings(
            allowed_hosts=[site.netloc, f"{site.hostname}:*"], allowed_origins=[f"{site.scheme}://{site.netloc}"],
        ),
    )
    return [Route(route.path, endpoint=_Limited(route.endpoint)) for route in app.routes]
