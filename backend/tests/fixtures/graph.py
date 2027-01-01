"""A small graph written straight to the test database."""
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_subsumption import EntitySubsumption
from app.models.entity_term import EntityTerm
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.models.source import Source
from app.models.source_revision import SourceRevision

NOW = datetime(2027, 1, 1, 12, tzinfo=timezone.utc)


class Graph:
    def __init__(self, db):
        self.db = db
        self.entities = {}

    async def entity(self, slug, names=None, aliases=(), category=None):
        entity = Entity(id=uuid4())
        self.db.add(entity)
        await self.db.flush()
        self.db.add(EntityRevision(
            id=uuid4(), entity_id=entity.id, slug=slug, is_current=True, status="confirmed", ui_category_id=category,
        ))
        for language, term in (names or {}).items():
            self.db.add(EntityTerm(id=uuid4(), entity_id=entity.id, term=term, language=language, is_display_name=True))
        for term in aliases:
            self.db.add(EntityTerm(id=uuid4(), entity_id=entity.id, term=term, language=None))
        self.entities[slug] = entity.id
        return entity.id

    async def kind_of(self, child, parent, active=True):
        self.db.add(EntitySubsumption(
            id=uuid4(), child_entity_id=self.entities[child], parent_entity_id=self.entities[parent],
            origin="manual", is_active=active,
        ))
        await self.db.flush()

    async def source(self, title, pubmed_date=None, year=2026, design="trial"):
        source = Source(id=uuid4())
        self.db.add(source)
        await self.db.flush()
        metadata = {"study_design": design} | ({"pubmed_date": pubmed_date} if pubmed_date else {})
        self.db.add(SourceRevision(
            id=uuid4(), source_id=source.id, kind="study", title=title, url="u", year=year, origin="Pain",
            is_current=True, status="confirmed", source_metadata=metadata,
        ))
        await self.db.flush()
        return source.id

    async def relation(self, source_id, roles, directions=("supports",), ages=None, rejected=False, status="confirmed",
                       kind="treats", **fields):
        """One revision per direction; `ages` is the age of each in days."""
        relation = Relation(id=uuid4(), source_id=source_id, is_rejected=rejected)
        self.db.add(relation)
        await self.db.flush()
        ages = ages or [5 * (len(directions) - i) for i in range(len(directions))]
        for i, direction in enumerate(directions):
            revision = RelationRevision(
                id=uuid4(), relation_id=relation.id, kind=kind, direction=direction, status=status,
                is_current=i == len(directions) - 1, created_at=NOW - timedelta(days=ages[i]), **fields,
            )
            self.db.add(revision)
            await self.db.flush()
            for role, slug in roles:
                self.db.add(RelationRoleRevision(
                    id=uuid4(), relation_revision_id=revision.id, entity_id=self.entities[slug], role_type=role,
                ))
        await self.db.flush()
        return relation.id
