"""Answers given to AI assistants. One structure for the JSON and the Markdown."""
from uuid import UUID

from app.schemas.base import Schema


class AgentConcept(Schema):
    entity_id: UUID
    slug: str
    name: str
    matched: str  # the words of the question that named it


class AmbiguousTerm(Schema):
    """One name shared by several concepts: the reader chooses, not the server."""
    matched: str
    candidates: list[AgentConcept]


class Recognition(Schema):
    concepts: list[AgentConcept]
    ambiguous: list[AmbiguousTerm]
    ignored: list[str]  # meaningful words of the question that name nothing here
