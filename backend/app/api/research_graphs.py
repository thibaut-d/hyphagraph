"""Account-private research graphs. Reading a snapshot never publishes it."""

from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.evidence_comparison import EvidenceComparison, Opinion
from app.schemas.finding_request import (
    Activity,
    DraftRead,
    DraftSend,
    DraftWrite,
    Preview,
    Reply,
    RequestRead,
    SendRequest,
    Target,
)
from app.schemas.research_graph import (
    ExistingSelection,
    FieldCorrection,
    GraphAppend,
    GraphCreate,
    GraphSnapshot,
    GraphVersion,
    NewSelection,
    Reassess,
)
from app.schemas.research_question import Ask, CreatedQuestion, Question, Reword
from app.schemas.research_review import (
    CardCommand,
    DecisionCommand,
    Resubmission,
    ReviewDetail,
    ReviewEntry,
    Submission,
)
from app.schemas.reuse import Download, ReuseCommand, Selection
from app.services.evidence_comparison import compare
from app.services.finding_request import FindingRequests
from app.services.graph_field import correct_field
from app.services.research_graph import ResearchGraphService
from app.services.research_question import ResearchQuestions
from app.services.research_review import ResearchReviewService
from app.services.reuse_package import archive
from app.services.reviewed_reuse import Reuse, conflict
from app.services.trial_search import TrialSearch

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
    entity_id: UUID | None = None, graphs: ResearchGraphService = Depends(service)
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


@router.post("/{graph_id}/reassess", status_code=201)
async def reassess(
    graph_id: UUID, data: Reassess, graphs: ResearchGraphService = Depends(service)
) -> GraphSnapshot:
    return await graphs.reassess(graph_id, data)


@router.post("/{graph_id}/versions", status_code=201)
async def append(
    graph_id: UUID,
    data: GraphAppend,
    graphs: ResearchGraphService = Depends(service),
) -> GraphSnapshot:
    return await graphs.append(graph_id, data)


@router.post("/questions", status_code=201)
async def ask(data: Ask, graphs: ResearchGraphService = Depends(service)) -> CreatedQuestion:
    return await ResearchQuestions(graphs).ask(data)


@router.get("/{graph_id}/questions")
async def questions(
    graph_id: UUID, graphs: ResearchGraphService = Depends(service)
) -> list[Question]:
    return await ResearchQuestions(graphs).for_graph(graph_id)


@router.get("/questions/{question_id}/trials")
async def trial_search(
    question_id: UUID, graphs: ResearchGraphService = Depends(service)
) -> TrialSearch | None:
    return await ResearchQuestions(graphs).search(question_id)


@router.post("/questions/{question_id}", status_code=201)
async def edit_question(
    question_id: UUID, data: Reword, graphs: ResearchGraphService = Depends(service)
) -> Question:
    return await ResearchQuestions(graphs).edit(question_id, data)


def reviews(graphs: ResearchGraphService = Depends(service)) -> ResearchReviewService:
    return ResearchReviewService(graphs)


@router.post("/requests/{request_id}/select", status_code=201)
async def select_proposal(
    request_id: UUID,
    data: NewSelection | ExistingSelection,
    journal: ResearchReviewService = Depends(reviews),
) -> GraphSnapshot:
    return await FindingRequests(journal).select_proposal(request_id, data)


@router.post("/requests/preview")
async def preview(data: Target, journal: ResearchReviewService = Depends(reviews)) -> Preview:
    return await FindingRequests(journal).preview(data)


@router.get("/requests/activity/{revision}")
async def correction_activity(
    revision: UUID, journal: ResearchReviewService = Depends(reviews)
) -> Activity:
    return await FindingRequests(journal).activity(revision)


@router.post("/requests/{request_id}/revise", status_code=201)
async def revise_request(
    request_id: UUID, journal: ResearchReviewService = Depends(reviews)
) -> DraftRead:
    return await FindingRequests(journal).revise(request_id)


@router.get("/requests/drafts")
async def drafts(
    revision: UUID | None = None, journal: ResearchReviewService = Depends(reviews)
) -> list[DraftRead]:
    return await FindingRequests(journal).drafts(revision)


@router.get("/requests/drafts/{draft_id}/history")
async def draft_history(
    draft_id: UUID, journal: ResearchReviewService = Depends(reviews)
) -> list[DraftRead]:
    return await FindingRequests(journal).history(draft_id)


@router.post("/requests/drafts", status_code=201)
async def save_draft(
    data: DraftWrite, journal: ResearchReviewService = Depends(reviews)
) -> DraftRead:
    return await FindingRequests(journal).save(data)


@router.post("/requests/drafts/{version_id}/send", status_code=201)
async def submit_draft(
    version_id: UUID, data: DraftSend, journal: ResearchReviewService = Depends(reviews)
) -> RequestRead:
    return await FindingRequests(journal).submit(version_id, data.reviewer_id)


@router.post("/requests/drafts/{version_id}/archive", status_code=204)
async def archive_draft(
    version_id: UUID, journal: ResearchReviewService = Depends(reviews)
) -> Response:
    await FindingRequests(journal).archive(version_id)
    return Response(status_code=204, headers={"Cache-Control": "private, no-store"})


@router.get("/requests")
async def requests(journal: ResearchReviewService = Depends(reviews)) -> list[RequestRead]:
    return await FindingRequests(journal).inbox()


@router.post("/requests", status_code=201)
async def send_request(
    data: SendRequest, journal: ResearchReviewService = Depends(reviews)
) -> RequestRead:
    return await FindingRequests(journal).send(data)


@router.post("/requests/{request_id}/reply")
async def reply(
    request_id: UUID, data: Reply, journal: ResearchReviewService = Depends(reviews)
) -> RequestRead:
    return await FindingRequests(journal).reply(request_id, data)


@router.get("/reviews")
async def inbox(journal: ResearchReviewService = Depends(reviews)) -> list[ReviewEntry]:
    return await journal.inbox()


@router.post("/reviews", status_code=201)
async def submit(
    data: Submission, journal: ResearchReviewService = Depends(reviews)
) -> ReviewDetail:
    return await journal.submit(data)


@router.get("/reviews/{review_id}/reuse")
async def reuse_workspace(
    review_id: UUID, journal: ResearchReviewService = Depends(reviews)
) -> dict:
    return await Reuse(journal).workspace(review_id)


@router.post("/reviews/{review_id}/reuse", status_code=201)
async def reuse_action(
    review_id: UUID, data: ReuseCommand, journal: ResearchReviewService = Depends(reviews)
) -> dict:
    return await Reuse(journal).record(review_id, data)


@router.post("/reviews/{review_id}/reuse/preview")
async def reuse_preview(
    review_id: UUID, data: Selection, journal: ResearchReviewService = Depends(reviews)
) -> dict:
    return await Reuse(journal).preview(review_id, data)


@router.post("/reviews/{review_id}/reuse/download")
async def reuse_download(
    review_id: UUID, data: Download, journal: ResearchReviewService = Depends(reviews)
) -> Response:
    manifest = await Reuse(journal).preview(review_id, data)
    if manifest["fingerprint"] != data.fingerprint:
        raise conflict()
    return Response(
        content=archive(manifest),
        media_type="application/zip",
        headers={
            "Cache-Control": "private, no-store",
            "Content-Disposition": f'attachment; filename="research-{data.fingerprint[:12]}.zip"',
        },
    )


@router.get("/reviews/{review_id}")
async def review(
    review_id: UUID, journal: ResearchReviewService = Depends(reviews)
) -> ReviewDetail:
    return await journal.read(review_id)


@router.get("/reviews/{review_id}/comparisons/{source_id}")
async def comparison(
    review_id: UUID, source_id: UUID, journal: ResearchReviewService = Depends(reviews)
) -> EvidenceComparison:
    return await compare(journal, review_id, source_id)


@router.post("/reviews/{review_id}/comparisons/{source_id}", status_code=201)
async def assess(
    review_id: UUID,
    source_id: UUID,
    data: Opinion,
    journal: ResearchReviewService = Depends(reviews),
) -> EvidenceComparison:
    return await compare(journal, review_id, source_id, data)


@router.post("/reviews/{review_id}/field-corrections", status_code=201)
async def correct_graph_field(
    review_id: UUID, data: FieldCorrection, journal: ResearchReviewService = Depends(reviews)
) -> GraphSnapshot:
    return await correct_field(journal, review_id, data)


@router.post("/reviews/{review_id}/corrections", status_code=201)
async def correct(
    review_id: UUID, data: Resubmission, journal: ResearchReviewService = Depends(reviews)
) -> ReviewDetail:
    return await journal.correct(review_id, data)


@router.post("/reviews/{review_id}/decision", status_code=201)
async def decide(
    review_id: UUID, data: DecisionCommand, journal: ResearchReviewService = Depends(reviews)
) -> ReviewDetail:
    return await journal.decide(review_id, data)


@router.post("/reviews/{review_id}/cards", status_code=201)
async def card(
    review_id: UUID, data: CardCommand, journal: ResearchReviewService = Depends(reviews)
) -> ReviewDetail:
    return await journal.edit_card(review_id, data)
