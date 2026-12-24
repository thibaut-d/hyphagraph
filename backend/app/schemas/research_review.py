"""The server derives authorship, shared evidence and timestamps."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints

from app.schemas.base import Schema
from app.schemas.research_graph import GraphSnapshot, GraphVersion

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Action = Literal["revise", "ready"]


class Submission(Schema):
    graph_id: UUID
    number: int = Field(ge=1)
    reviewer_id: UUID
    question: Text = Field(max_length=500)


class Decision(Schema):
    action: Action
    reason: Text = Field(max_length=2000)


class RecordedDecision(Decision):
    actor_id: UUID | None
    created_at: datetime


class ReviewEntry(Schema):
    id: UUID
    version: GraphVersion
    received: bool
    question: str
    submitted_at: datetime
    action: Action | None


class ReviewDetail(ReviewEntry):
    version: GraphSnapshot
    author_id: UUID | None
    reviewer_id: UUID | None
    decision: RecordedDecision | None
    changed: bool
