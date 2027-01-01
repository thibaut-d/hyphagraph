"""
What is new on one or several subjects. Read-only.

Two questions are kept apart:
- publications: studies that entered PubMed in the period (utils/pubmed_dates.py), with what
  each one reports on the subjects;
- readings: findings already stored whose direction was corrected in the period. That is not
  a new study, and the previous direction stays visible.

A subject brings its subtypes (active entity_subsumptions), as the roll-ups of its page do.
"""
from __future__ import annotations

import re
import unicodedata
from calendar import monthrange
from collections import defaultdict
from datetime import date, datetime, time, timezone
from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.models.source_revision import SourceRevision
from app.models.ui_category import UiCategory
from app.schemas.watch import (
    WatchChange,
    WatchChosenSubject,
    WatchFinding,
    WatchParticipant,
    WatchPublication,
    WatchPublications,
    WatchReading,
    WatchReadings,
    WatchSource,
    WatchSubject,
    WatchSubjectOption,
)
from app.services.entity_service import EntityService
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.inference.read_models import load_display_names, resolve_entity_slugs
from app.services.query_predicates import canonical_entity_predicate, canonical_relation_predicate
from app.utils.publication_notices import publication_notice
from app.utils.pubmed_dates import KEY as PUBMED_DATE

# What a treatment is compared with is not what the finding is about.
COMPARATOR_ROLES = ("control_group", "comparator", "comparison_group", "control")
LONGEST_PERIOD = 24
SUGGESTED_CATEGORIES = ("diseases", "drugs", "treatments")

_PUBMED_DATE = SourceRevision.source_metadata[PUBMED_DATE].as_string()
_DESIGN = SourceRevision.source_metadata["study_design"].as_string()


def period_start(months: int, today: date) -> date:
    """Same day `months` earlier, or the last day of a shorter month."""
    index = today.year * 12 + today.month - 1 - months
    year, month = index // 12, index % 12 + 1
    return date(year, month, min(today.day, monthrange(year, month)[1]))


def _today() -> date:
    return datetime.now(timezone.utc).date()


def _plain(text: str) -> str:
    if not text.isascii():
        text = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))
    return re.sub(r"[-_\s]+", " ", text).strip().lower()


def _match(name: str, wanted: str) -> int | None:
    """0 exact, 1 start of the name, 2 start of a word, 3 inside a word."""
    plain = _plain(name)
    if plain == wanted:
        return 0
    if plain.startswith(wanted):
        return 1
    if f" {wanted}" in plain:
        return 2
    return 3 if len(wanted) > 2 and wanted in plain else None


def _published_since(since: date):
    """Entered PubMed in the period. Without a PubMed date only the year is known: the source
    is kept when that whole year lies in the period. An old article that PubMed indexed late
    is not news."""
    return or_(
        and_(
            _PUBMED_DATE >= since.isoformat(),
            or_(SourceRevision.year.is_(None), SourceRevision.year >= since.year - 1),
        ),
        and_(
            _PUBMED_DATE.is_(None),
            SourceRevision.year >= (since.year if since == date(since.year, 1, 1) else since.year + 1),
        ),
    )


def _about(groups: dict[UUID, set[UUID]], link: str) -> list:
    """Relation revisions naming any subject, or all of them in one finding. Each subject comes
    with the entities that stand for it: itself, and its subtypes when they are included."""
    def naming(ids: set[UUID]):
        return RelationRevision.id.in_(
            select(RelationRoleRevision.relation_revision_id).where(
                RelationRoleRevision.entity_id.in_(ids),
                RelationRoleRevision.role_type.not_in(COMPARATOR_ROLES),
            )
        )

    if not groups:
        return []
    if link != "all":
        return [naming(set().union(*groups.values()))]
    # A subtype chosen on its own no longer stands for its parent: one participant would
    # otherwise count as two linked subjects.
    return [
        naming(ids.difference(*(other for j, other in groups.items() if j != i and j in ids)))
        for i, ids in groups.items()
    ]


def _source_read(revision: SourceRevision) -> WatchSource:
    metadata = revision.source_metadata or {}
    return WatchSource(
        id=revision.source_id, title=revision.title, year=revision.year, journal=revision.origin,
        study_design=metadata.get("study_design"), pubmed_date=metadata.get(PUBMED_DATE),
        publication_notice=publication_notice(metadata),
    )


class WatchService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def search_subjects(self, query: str, limit: int = 12) -> list[WatchSubjectOption]:
        """Entities by any of their names, best match then most recent publications. Without
        a query, the diseases and treatments most published on."""
        wanted = _plain(query)
        best: dict[UUID, tuple[int, str | None]] = {}
        if wanted:
            # A superset in SQL, where accents and separators match any character; _match decides.
            pattern = "%" + re.sub(r"[^bdfghjklmpqrstvwxz0-9]", "_", wanted) + "%"
            slugs = await self.db.execute(
                select(Entity.id, EntityRevision.slug)
                .join(EntityRevision, EntityRevision.entity_id == Entity.id)
                .where(canonical_entity_predicate(), func.lower(EntityRevision.slug).like(pattern))
            )
            terms = await self.db.execute(
                select(EntityTerm.entity_id, EntityTerm.term, EntityTerm.is_display_name)
                .join(Entity, Entity.id == EntityTerm.entity_id)
                .join(EntityRevision, EntityRevision.entity_id == Entity.id)
                .where(canonical_entity_predicate(), func.lower(EntityTerm.term).like(pattern))
            )
            names = [(i, slug, True) for i, slug in slugs] + [tuple(row) for row in terms]
            for entity_id, name, displayed in sorted(names, key=lambda n: (not n[2], n[1])):
                rank = _match(name, wanted)
                if rank is None:
                    continue
                if entity_id not in best or rank < best[entity_id][0]:
                    best[entity_id] = (rank, None if displayed else name)
        counts = await self._recent_counts(list(best) if wanted else None)
        if not wanted:
            best = {entity_id: (0, None) for entity_id in counts}
        chosen = sorted(best, key=lambda i: (best[i][0], -counts.get(i, 0), str(i)))[:limit]

        names = await load_display_names(self.db, set(chosen))
        rows = await self.db.execute(
            select(EntityRevision.entity_id, EntityRevision.slug, UiCategory.labels)
            .outerjoin(UiCategory, UiCategory.id == EntityRevision.ui_category_id)
            .where(EntityRevision.entity_id.in_(chosen), EntityRevision.is_current.is_(True))
        )
        found = {entity_id: (slug, labels) for entity_id, slug, labels in rows}
        return [
            WatchSubjectOption(
                id=i, slug=found[i][0], display_names=names.get(i, {}), category=found[i][1],
                matched=best[i][1], recent_count=counts.get(i, 0),
            )
            for i in chosen
        ]

    async def _recent_counts(self, entity_ids: list[UUID] | None) -> dict[UUID, int]:
        """Recent publications per entity, subtypes included; None: every entity of the
        suggested categories."""
        if entity_ids is None:
            entity_ids = list((await self.db.execute(
                select(EntityRevision.entity_id)
                .join(Entity, Entity.id == EntityRevision.entity_id)
                .join(UiCategory, UiCategory.id == EntityRevision.ui_category_id)
                .where(canonical_entity_predicate(), UiCategory.slug.in_(SUGGESTED_CATEGORIES))
            )).scalars())
        rows = await self.db.execute(
            select(RelationRoleRevision.entity_id, Relation.source_id).distinct()
            .join(RelationRevision, RelationRevision.id == RelationRoleRevision.relation_revision_id)
            .join(Relation, Relation.id == RelationRevision.relation_id)
            .join(SourceRevision, SourceRevision.source_id == Relation.source_id)
            .where(
                canonical_relation_predicate(),
                SourceRevision.is_current.is_(True),
                SourceRevision.status == "confirmed",
                _published_since(period_start(LONGEST_PERIOD, _today())),
                RelationRoleRevision.role_type.not_in(COMPARATOR_ROLES),
            )
        )
        sources: dict[UUID, set[UUID]] = defaultdict(set)
        for entity_id, source_id in rows:
            sources[entity_id].add(source_id)
        below = await EntitySubsumptionService(self.db).descendants_of_each(entity_ids)
        counts = {i: len(set().union(*(sources[j] for j in (below[i] | {i}) & sources.keys()))) for i in entity_ids}
        return {i: count for i, count in counts.items() if count}

    async def _subjects(self, refs: list[str]) -> list[WatchChosenSubject]:
        """Slugs or ids, following merges so that an old link keeps working. An unknown one is
        an error: ignoring it would answer another question."""
        entities = EntityService(self.db)
        found = [await entities.get_by_ref_following_moves(ref) for ref in dict.fromkeys(refs)]
        unique = {entity.id: entity for entity in found}
        below = await EntitySubsumptionService(self.db).descendants_of_each(unique)
        rows = await self.db.execute(
            select(Entity.id, EntityRevision.slug)
            .join(EntityRevision, EntityRevision.entity_id == Entity.id)
            .where(canonical_entity_predicate(), Entity.id.in_(set().union(*below.values())))
            .order_by(EntityRevision.slug)
        )
        slugs = {i: slug for i, slug in rows}
        names = await load_display_names(self.db, unique.keys() | slugs.keys())
        return [
            WatchChosenSubject(
                id=i, slug=e.slug, display_names=names.get(i, {}),
                narrower=[
                    WatchSubject(id=j, slug=slug, display_names=names.get(j, {}))
                    for j, slug in slugs.items() if j in below[i]
                ],
            )
            for i, e in unique.items()
        ]

    @staticmethod
    def _groups(subjects: list[WatchChosenSubject], narrower: bool) -> dict[UUID, set[UUID]]:
        return {s.id: {s.id, *(n.id for n in s.narrower if narrower)} for s in subjects}

    async def publications(
        self, refs: list[str], *, link: str = "any", narrower: bool = True, months: int = 3, design: str | None = None,
        limit: int = 20, offset: int = 0,
    ) -> WatchPublications:
        subjects = await self._subjects(refs)
        groups = self._groups(subjects, narrower)
        ids = set().union(*groups.values())
        since = period_start(months, _today())
        about = _about(groups, link)
        conditions = [
            SourceRevision.is_current.is_(True), SourceRevision.status == "confirmed", _published_since(since),
        ]
        if design:
            conditions.append(_DESIGN == design)
        if about:
            conditions.append(SourceRevision.source_id.in_(
                select(Relation.source_id)
                .join(RelationRevision, RelationRevision.relation_id == Relation.id)
                .where(canonical_relation_predicate(), *about)
            ))
        total = await self.db.scalar(select(func.count()).select_from(SourceRevision).where(*conditions)) or 0
        sources = (await self.db.execute(
            select(SourceRevision).where(*conditions)
            .order_by(
                _PUBMED_DATE.is_(None), _PUBMED_DATE.desc(), SourceRevision.year.desc(), SourceRevision.source_id,
            )
            .limit(limit).offset(offset)
        )).scalars().all()

        rows = (await self.db.execute(
            select(Relation.source_id, RelationRevision)
            .join(RelationRevision, RelationRevision.relation_id == Relation.id)
            .where(
                canonical_relation_predicate(), Relation.source_id.in_([s.source_id for s in sources]), *about,
            )
            .options(selectinload(RelationRevision.roles))
            .order_by(RelationRevision.created_at, RelationRevision.relation_id)
        )).all()
        people = await self._participants([revision for _, revision in rows])
        findings: dict[UUID, dict[tuple, WatchFinding]] = defaultdict(dict)
        for source_id, revision in rows:
            participants = people[revision.id]
            key = (revision.kind, tuple(sorted((p.role_type, str(p.entity_id)) for p in participants)))
            finding = findings[source_id].setdefault(
                key, WatchFinding(kind=revision.kind, participants=participants, directions={}, relation_ids=[]),
            )
            finding.relation_ids.append(revision.relation_id)
            if revision.direction:
                finding.directions[revision.direction] = finding.directions.get(revision.direction, 0) + 1

        def first(finding: WatchFinding) -> tuple:
            """Findings about the subject before those that only mention it."""
            main = any(p.entity_id in ids and p.role_type in ("agent", "target") for p in finding.participants)
            return not main, -len(finding.relation_ids)

        return WatchPublications(
            subjects=subjects, since=since, total=total, limit=limit, offset=offset,
            items=[
                WatchPublication(
                    source=_source_read(s), findings=sorted(findings[s.source_id].values(), key=first),
                )
                for s in sources
            ],
        )

    async def readings(
        self, refs: list[str], *, link: str = "any", narrower: bool = True, months: int = 3, design: str | None = None,
        limit: int = 20, offset: int = 0,
    ) -> WatchReadings:
        subjects = await self._subjects(refs)
        since = period_start(months, _today())
        # Each revision next to the one before it: a later edit that keeps the direction does
        # not hide the correction.
        steps = (
            select(
                RelationRevision.relation_id, RelationRevision.direction, RelationRevision.created_at,
                func.lag(RelationRevision.direction).over(
                    partition_by=RelationRevision.relation_id,
                    order_by=(RelationRevision.created_at, RelationRevision.is_current),
                ).label("previous"),
            )
            .where(RelationRevision.status == "confirmed")
            .subquery()
        )
        ranked = (
            select(
                steps.c.relation_id, steps.c.previous, steps.c.direction, steps.c.created_at,
                func.row_number().over(
                    partition_by=steps.c.relation_id, order_by=steps.c.created_at.desc(),
                ).label("place"),
            )
            .where(
                steps.c.previous != steps.c.direction,
                steps.c.created_at >= datetime.combine(since, time(), timezone.utc),
            )
            .subquery()
        )
        conditions = [
            canonical_relation_predicate(), SourceRevision.is_current.is_(True),
            SourceRevision.status == "confirmed", ranked.c.place == 1,
            *_about(self._groups(subjects, narrower), link),
        ]
        if design:
            conditions.append(_DESIGN == design)

        def changed(*columns):
            return (
                select(*columns).select_from(ranked)
                .join(Relation, Relation.id == ranked.c.relation_id)
                .join(RelationRevision, RelationRevision.relation_id == Relation.id)
                .join(SourceRevision, SourceRevision.source_id == Relation.source_id)
                .where(*conditions)
            )

        total, change_total = (await self.db.execute(
            changed(func.count(func.distinct(Relation.source_id)), func.count())
        )).one()
        latest = func.max(ranked.c.created_at)
        source_ids = (await self.db.execute(
            changed(Relation.source_id).group_by(Relation.source_id)
            .order_by(latest.desc(), Relation.source_id).limit(limit).offset(offset)
        )).scalars().all()
        rows = (await self.db.execute(
            changed(SourceRevision, RelationRevision, ranked.c.previous, ranked.c.direction, ranked.c.created_at)
            .where(Relation.source_id.in_(source_ids))
            .options(selectinload(RelationRevision.roles))
            .order_by(ranked.c.created_at.desc(), Relation.id)
        )).all()
        people = await self._participants([row[1] for row in rows])
        sources: dict[UUID, WatchSource] = {}
        changes: dict[UUID, list[WatchChange]] = defaultdict(list)
        for source, revision, previous, direction, changed_at in rows:
            sources[source.source_id] = _source_read(source)
            changes[source.source_id].append(WatchChange(
                relation_id=revision.relation_id, kind=revision.kind, participants=people[revision.id],
                previous_direction=previous, direction=direction, changed_at=changed_at,
            ))
        return WatchReadings(
            subjects=subjects, since=since, total=total, change_total=change_total, limit=limit, offset=offset,
            items=[WatchReading(source=sources[i], changes=changes[i]) for i in source_ids],
        )

    async def _participants(self, revisions: list[RelationRevision]) -> dict[UUID, list[WatchParticipant]]:
        entity_ids = {role.entity_id for revision in revisions for role in revision.roles}
        slugs = await resolve_entity_slugs(self.db, entity_ids)
        names = await load_display_names(self.db, entity_ids)
        return {
            revision.id: [
                WatchParticipant(
                    entity_id=role.entity_id, role_type=role.role_type,
                    entity_slug=slugs.get(role.entity_id), display_names=names.get(role.entity_id, {}),
                )
                for role in revision.roles if role.role_type not in COMPARATOR_ROLES
            ]
            for revision in revisions
        }
