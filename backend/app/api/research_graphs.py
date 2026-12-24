"""Account-private research graphs. Reading a snapshot never publishes it."""

from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.research_graph import GraphAppend, GraphCreate, GraphSnapshot, GraphVersion
from app.services.research_graph import ResearchGraphService

router = APIRouter(prefix="/research-graphs", tags=["research graphs"])


def service(
    response: Response,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ResearchGraphService:
    response.headers["Cache-Control"] = "private, no-store"
    return ResearchGraphService(db, user.id)


@router.get("")
async def library(
    entity_id: UUID, graphs: ResearchGraphService = Depends(service)
) -> list[GraphVersion]:
    return await graphs.library(entity_id)


@router.post("", status_code=201)
async def create(
    data: GraphCreate, graphs: ResearchGraphService = Depends(service)
) -> GraphSnapshot:
    return await graphs.create(data)


@router.get("/{graph_id}/versions")
async def history(
    graph_id: UUID, graphs: ResearchGraphService = Depends(service)
) -> list[GraphVersion]:
    return await graphs.history(graph_id)


@router.get("/{graph_id}/versions/{number}")
async def read(
    graph_id: UUID,
    number: int,
    graphs: ResearchGraphService = Depends(service),
) -> GraphSnapshot:
    return await graphs.read(graph_id, number)


@router.post("/{graph_id}/versions", status_code=201)
async def append(
    graph_id: UUID,
    data: GraphAppend,
    graphs: ResearchGraphService = Depends(service),
) -> GraphSnapshot:
    return await graphs.append(graph_id, data)
