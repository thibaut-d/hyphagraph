"""Opt-in pilot router. Deliberately absent from the public application."""

from collections.abc import Iterator
from contextlib import contextmanager
from uuid import UUID

from fastapi import APIRouter, Depends, Response

from app.database import AsyncSessionLocal
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.workbench import Digest
from app.schemas.workbench_domain import Contract, Identifier
from app.schemas.workbench_question import (
    Answer,
    Expansion,
    Layout,
    PassageView,
    Restored,
    SavedQuestion,
    Selection,
    Window,
    WindowRequest,
)
from app.services.workbench_export import WorkbenchExport
from app.services.workbench_question import page_answer
from app.utils.errors import ForbiddenException, ValidationException

router = APIRouter(prefix="/workbench/{project_id}")


class Current(Contract):
    selection: Selection
    key: Digest


class Bookmark(Current):
    name: str
    layout: Layout


class Inspect(Current):
    revision: Identifier
    anchor: Identifier


def service(user: User = Depends(get_current_user)) -> WorkbenchExport:
    return WorkbenchExport(AsyncSessionLocal, user.id)


@contextmanager
def _guard(response: Response) -> Iterator[None]:
    response.headers["Cache-Control"] = "private, no-store"
    try:
        yield
    except PermissionError as exc:
        raise ForbiddenException() from exc
    except (ValueError, LookupError) as exc:
        raise ValidationException("Invalid or outdated workbench selection") from exc


@router.post("/resolve")
async def resolve(
    project_id: UUID,
    query: Selection,
    response: Response,
    reader: WorkbenchExport = Depends(service),
) -> Answer:
    with _guard(response):
        return await reader.resolve(project_id, query)


@router.post("/window")
async def window(
    project_id: UUID,
    query: WindowRequest,
    response: Response,
    reader: WorkbenchExport = Depends(service),
) -> Window:
    with _guard(response):
        return page_answer(await reader.resolve(project_id, query.selection), query)


@router.post("/bookmark")
async def bookmark(
    project_id: UUID,
    query: Bookmark,
    response: Response,
    reader: WorkbenchExport = Depends(service),
) -> SavedQuestion:
    with _guard(response):
        return await reader.bookmark(
            project_id, query.selection, query.key, query.name, query.layout
        )


@router.post("/reopen")
async def reopen(
    project_id: UUID,
    query: SavedQuestion,
    response: Response,
    reader: WorkbenchExport = Depends(service),
) -> Restored:
    with _guard(response):
        return await reader.reopen(project_id, query)


@router.post("/expand")
async def expand(
    project_id: UUID, query: Current, response: Response, reader: WorkbenchExport = Depends(service)
) -> Expansion:
    with _guard(response):
        return await reader.expand(project_id, query.selection, query.key)


@router.post("/inspect")
async def inspect(
    project_id: UUID, query: Inspect, response: Response, reader: WorkbenchExport = Depends(service)
) -> PassageView:
    with _guard(response):
        return await reader.inspect(
            project_id, query.selection, query.key, query.revision, query.anchor
        )


@router.post("/download")
async def download(
    project_id: UUID, query: Current, response: Response, reader: WorkbenchExport = Depends(service)
) -> Response:
    with _guard(response):
        data = await reader.download(project_id, query.selection, query.key)
        return Response(
            content=data,
            media_type="application/zip",
            headers={
                "Content-Disposition": "attachment; filename=hyphagraph-choice.zip",
                "Cache-Control": response.headers["Cache-Control"],
            },
        )
