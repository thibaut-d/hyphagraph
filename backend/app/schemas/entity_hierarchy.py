from uuid import UUID

from app.schemas.base import Schema


class HierarchyLinkRead(Schema):
    """A parent or child of an entity in the "is a kind of" hierarchy."""

    link_id: UUID
    entity_id: UUID
    slug: str
    origin: str  # "consolidation" (automatic, two-model check) or "manual"
    reason: str | None = None


class EntityHierarchyRead(Schema):
    entity_id: UUID
    parents: list[HierarchyLinkRead]
    children: list[HierarchyLinkRead]
