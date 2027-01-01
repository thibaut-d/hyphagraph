from uuid import UUID

from sqlalchemy import and_, select

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision


def canonical_entity_predicate() -> object:
    """Entities that may participate in newly created canonical relations."""
    return and_(
        EntityRevision.is_current == True,  # noqa: E712
        EntityRevision.status == "confirmed",
        Entity.is_merged == False,  # noqa: E712
        Entity.is_rejected == False,  # noqa: E712
    )


def canonical_relation_predicate() -> object:
    """Current confirmed non-rejected relations visible in the canonical graph."""
    return and_(
        RelationRevision.is_current == True,  # noqa: E712
        RelationRevision.status == "confirmed",
        Relation.is_rejected == False,  # noqa: E712
    )


def relation_filter_conditions(*, entity_id: UUID | None = None, kind: str | None = None) -> list:
    """Conditions of the relations list, shared with its export so both hold the same rows."""
    conditions = []
    if entity_id is not None:
        conditions.append(
            RelationRevision.id.in_(
                select(RelationRoleRevision.relation_revision_id).where(
                    RelationRoleRevision.entity_id == entity_id
                )
            )
        )
    if kind is not None:
        conditions.append(RelationRevision.kind == kind)
    return conditions
