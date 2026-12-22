"""Transaction boundary for one isolated, independent workbench run.

Construct with a trusted authenticated user ID. Never reuse caller sessions, cached
membership or the active graph's reading cache. All operations lock the project first.
"""

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from hashlib import sha256
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.user import User
from app.models.workbench import (
    WorkEdition,
    WorkEvent,
    WorkFreeze,
    WorkMember,
    WorkProject,
    WorkRevision,
)
from app.schemas.workbench import DiagramBranch, Hold
from app.schemas.workbench_domain import unique
from app.schemas.workbench_project import (
    Arm,
    Assignment,
    Edition,
    Freeze,
    FrozenDraft,
    Manifest,
    Pair,
    Submission,
)
from app.services.workbench import check_anchors, check_draft

_WRITERS = {"H0": "author", "A0": "worker", "R": "reference"}
_DENIED = "workbench access denied"


class Conflict(ValueError):
    """Retry only after resolving an identity or predecessor conflict."""


def _digest(value: object) -> str:
    content = json.dumps(
        value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    )
    return sha256(content.encode("utf-8")).hexdigest()


def _object(pairs: list[tuple[str, object]]) -> dict[str, object]:
    unique((k for k, _ in pairs), "JSON key")
    return dict(pairs)


def _coverage(manifest: Manifest, submission: Submission) -> tuple[str, ...]:
    selected = {(p.document_revision_id, p.page): p for p in manifest.pages}
    seen: set[tuple[str, int]] = set()
    gaps = []
    for p in submission.pages:
        key = (p.document_revision_id, p.page)
        if key in seen or key not in selected:
            raise ValueError(f"duplicate or unselected page {key}")
        seen.add(key)
        expected = set(selected[key].visual_ids)
        unique(p.inspected_visual_ids, "visual inspection")
        if not expected.issuperset(p.inspected_visual_ids):
            raise ValueError(f"unknown visual on {key}")
        if p.status != "processed":
            gaps.append(f"{p.status} {key}")
        gaps.extend(f"uninspected {v}" for v in expected.difference(p.inspected_visual_ids))
    gaps.extend(f"missing {key}" for key in selected.keys() - seen)
    unique(submission.resolved_anchor_ids, "resolved anchor")
    anchors = {a.id for a in manifest.anchors}
    if not anchors.issuperset(submission.resolved_anchor_ids):
        raise ValueError("unselected anchor")
    gaps.extend(f"unresolved {a}" for a in anchors.difference(submission.resolved_anchor_ids))
    return tuple(sorted(gaps))


def _validate(project: WorkProject, submission: Submission) -> tuple[str, ...]:
    manifest = Manifest.model_validate(project.manifest)
    draft = submission.draft
    if draft.project_id != f"project:{project.id}":
        raise ValueError("foreign project")
    if draft.documents != manifest.documents or draft.anchors != manifest.anchors:
        raise ValueError("source selection differs from manifest")
    checked = check_draft(draft, manifest.domain)
    gaps = list(_coverage(manifest, submission))
    for row in checked:
        if isinstance(row.scope, Hold):
            gaps.append(f"{row.assertion.revision_id} {row.scope.reason} {row.scope.field}")
    return tuple(gaps)


def _timestamp(value: datetime) -> datetime:
    # TimestampMixin writes UTC. SQLite strips the timezone on a later read.
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value


def _freeze_record(row: WorkFreeze) -> Freeze:
    return Freeze(
        snapshot_id=row.snapshot_id,
        number=row.number,
        digest=row.digest,
        created_at=_timestamp(row.created_at),
        actor_id=row.actor_id,
    )


def _edition(project: WorkProject, row: WorkEdition) -> Edition:
    if _digest(row.payload) != row.digest:
        raise Conflict("corrupt draft edition")
    submission = Submission.model_validate(row.payload)
    return Edition(
        number=row.number,
        actor_id=row.actor_id,
        created_at=_timestamp(row.created_at),
        digest=row.digest,
        submission=submission,
        gaps=_validate(project, submission),
    )


def _seal_digest(project: WorkProject, row: WorkEdition) -> str:
    return _digest([str(project.id), project.digest, row.arm, row.number, row.digest])


async def _record_revisions(db: AsyncSession, row: WorkEdition, submission: Submission) -> None:
    history = await db.scalars(
        select(WorkRevision)
        .where(
            WorkRevision.project_id == row.project_id,
            WorkRevision.arm == row.arm,
        )
        .order_by(WorkRevision.number)
    )
    latest: dict[str, WorkRevision] = {}
    known = set()
    for previous in history:
        latest[previous.assertion_id] = previous
        known.add(previous.revision_id)
    for index, item in enumerate(submission.draft.assertions):
        digest = _digest(item.model_dump(mode="json"))
        prior = latest.get(item.assertion_id)
        if prior and prior.revision_id == item.revision_id and prior.digest == digest:
            continue
        if item.revision_id in known:
            raise Conflict(f"assertions[{index}] reused revision {item.revision_id}")
        if item.parent_revision_id != (prior.revision_id if prior else None):
            raise Conflict(f"assertions[{index}] invalid predecessor for {item.assertion_id}")
        db.add(
            WorkRevision(
                project_id=row.project_id,
                arm=row.arm,
                number=row.number,
                digest=digest,
                assertion_id=item.assertion_id,
                revision_id=item.revision_id,
                parent_id=item.parent_revision_id,
            )
        )


async def _load_frozen(db: AsyncSession, project: WorkProject, seal: WorkFreeze) -> FrozenDraft:
    row = await db.get(
        WorkEdition, {"project_id": project.id, "arm": seal.arm, "number": seal.number}
    )
    if row is None or _seal_digest(project, row) != seal.digest:
        raise Conflict("invalid frozen edition")
    return FrozenDraft(freeze=_freeze_record(seal), edition=_edition(project, row))


class WorkbenchProjectService:
    def __init__(self, sessions: async_sessionmaker[AsyncSession], actor_id: UUID):
        self.sessions = sessions
        self.actor_id = actor_id

    async def create(self, manifest: Manifest, assignments: tuple[Assignment, ...]) -> UUID:
        unique([str(self.actor_id), *(str(a.user_id) for a in assignments)], "project member")
        check_anchors(manifest.documents, manifest.anchors)
        for anchor in manifest.anchors:
            if isinstance(anchor.location, DiagramBranch) and not any(
                p.document_revision_id == anchor.document_revision_id
                and p.page == anchor.page
                and anchor.id in p.visual_ids
                for p in manifest.pages
            ):
                raise ValueError(f"diagram absent from checklist {anchor.id}")
        members = {a.user_id: a.role for a in assignments}
        roles: dict[UUID, str] = {self.actor_id: "coordinator", **members}
        async with self.sessions.begin() as db:
            active = await db.scalars(
                select(User.id).where(User.id.in_(roles.keys()), User.is_active.is_(True))
            )
            if set(active) != set(roles):
                raise PermissionError(_DENIED)
            payload = manifest.model_dump(mode="json")
            project = WorkProject(manifest=payload, actor_id=self.actor_id, digest=_digest(payload))
            db.add(project)
            await db.flush()
            for user, role in roles.items():
                db.add(WorkMember(project_id=project.id, user_id=user, role=role))
            return project.id

    @asynccontextmanager
    async def _access(
        self,
        project_id: UUID,
        action: str,
        role: str | None = None,
    ) -> AsyncIterator[tuple[AsyncSession, WorkProject]]:
        async with self.sessions.begin() as db:
            project = await db.scalar(
                select(WorkProject).where(WorkProject.id == project_id).with_for_update()
            )
            if project is None:
                raise PermissionError(_DENIED)
            member_role = await db.scalar(
                select(WorkMember.role)
                .join(User, User.id == WorkMember.user_id)
                .where(
                    WorkMember.project_id == project_id,
                    WorkMember.user_id == self.actor_id,
                    WorkMember.revoked_at.is_(None),
                    User.is_active.is_(True),
                )
            )
            if member_role and (role is None or member_role == role):
                if _digest(project.manifest) != project.digest:
                    raise Conflict("corrupt run manifest")
                yield db, project
                return
            # Commit the denial before raising. A rejected request carries no draft details.
            db.add(
                WorkEvent(
                    project_id=project_id, actor_id=self.actor_id, action=action, allowed=False
                )
            )
        raise PermissionError(_DENIED)

    async def manifest(self, project_id: UUID) -> Manifest:
        async with self._access(project_id, "manifest") as (_, project):
            return Manifest.model_validate(project.manifest)

    async def revoke(self, project_id: UUID, user_id: UUID) -> None:
        async with self._access(project_id, "revoke", "coordinator") as (db, _):
            member = await db.get(WorkMember, (project_id, user_id))
            if not member or member.role == "coordinator" or member.revoked_at:
                raise Conflict("member cannot be revoked")
            member.revoked_at = datetime.now(UTC)
            db.add(
                WorkEvent(
                    project_id=project_id,
                    actor_id=self.actor_id,
                    action="revoke",
                    subject_id=user_id,
                    allowed=True,
                )
            )

    async def mark_assisted(self, project_id: UUID) -> None:
        """Record external disclosure irreversibly, even if neither draft is frozen."""
        async with self._access(project_id, "assisted", "coordinator") as (db, _):
            db.add(
                WorkEvent(
                    project_id=project_id, actor_id=self.actor_id, action="assisted", allowed=True
                )
            )

    async def import_manual(self, project_id: UUID, raw_json: str, *, expected: int) -> Edition:
        """H0 envelope with an explicit pinned schema and a KW-03 submission."""
        return await self.save(project_id, "H0", raw_json, expected=expected, versioned=True)

    async def save(
        self, project_id: UUID, arm: Arm, raw_json: str, *, expected: int, versioned: bool = False
    ) -> Edition:
        async with self._access(project_id, f"save:{arm}", _WRITERS[arm]) as (db, project):
            data = json.loads(raw_json, object_pairs_hook=_object)
            if versioned:
                if not isinstance(data, dict) or set(data) != {"schema_version", "submission"}:
                    raise ValueError("invalid submission envelope")
                if data["schema_version"] != project.manifest["schema_version"]:
                    raise ValueError("unsupported schema version")
                data = data["submission"]
            submission = Submission.model_validate(data)
            for index, item in enumerate(submission.draft.assertions):
                if (arm == "A0") != (item.origin == "extracted"):
                    raise ValueError(f"assertions[{index}] origin incompatible with {arm}")
            payload = submission.model_dump(mode="json")
            digest = _digest(payload)
            external = submission.draft.snapshot_id
            selected = (WorkEdition.project_id == project_id, WorkEdition.arm == arm)
            replay = await db.scalar(
                select(WorkEdition).where(*selected, WorkEdition.external_id == external)
            )
            if replay:
                if replay.digest != digest:
                    raise Conflict("changed content under immutable import ID")
                return _edition(project, replay)
            latest = await db.scalar(select(func.max(WorkEdition.number)).where(*selected))
            frozen = await db.get(WorkFreeze, (project_id, arm))
            if expected != (latest or 0) or frozen is not None:
                raise Conflict("stale or frozen draft")
            row = WorkEdition(
                project_id=project_id,
                arm=arm,
                actor_id=self.actor_id,
                number=expected + 1,
                external_id=external,
                payload=payload,
                digest=digest,
            )
            db.add(row)
            await db.flush()
            await _record_revisions(db, row, submission)
            return _edition(project, row)

    async def read(self, project_id: UUID, arm: Arm, number: int | None = None) -> Edition:
        async with self._access(project_id, f"read:{arm}", _WRITERS[arm]) as (db, project):
            query = select(WorkEdition).where(
                WorkEdition.project_id == project_id, WorkEdition.arm == arm
            )
            if number is not None:
                query = query.where(WorkEdition.number == number)
            row = await db.scalar(query.order_by(WorkEdition.number.desc()).limit(1))
            if row is None:
                raise LookupError("unknown edition")
            return _edition(project, row)

    async def freeze(self, project_id: UUID, arm: Arm, *, expected: int) -> Freeze:
        async with self._access(project_id, f"freeze:{arm}", _WRITERS[arm]) as (db, project):
            row = await db.scalar(
                select(WorkEdition)
                .where(
                    WorkEdition.project_id == project_id,
                    WorkEdition.arm == arm,
                )
                .order_by(WorkEdition.number.desc())
                .limit(1)
            )
            if not row or row.number != expected:
                raise Conflict("stale or missing draft")
            if gaps := _edition(project, row).gaps:
                raise Conflict(f"incomplete coverage {gaps}")
            seal = await db.get(WorkFreeze, (project_id, arm))
            if not seal:
                seal = WorkFreeze(
                    project_id=project_id,
                    arm=arm,
                    number=row.number,
                    snapshot_id=uuid4(),
                    digest=_seal_digest(project, row),
                    actor_id=self.actor_id,
                )
                db.add(seal)
                await db.flush()
            return _freeze_record(seal)

    async def reveal(self, project_id: UUID) -> Pair:
        """No result or partial counts until the independent pair is sealed."""
        async with self._revealed(project_id) as (_, _, pair):
            return pair

    @asynccontextmanager
    async def _revealed(
        self, project_id: UUID
    ) -> AsyncIterator[tuple[AsyncSession, WorkProject, Pair]]:
        """Keep authorization and any dependent reviewer operation under one lock."""
        async with self._review_session(project_id, assisted_only=False) as (db, project, arms):
            yield db, project, Pair(manual=arms["H0"], machine=arms["A0"])

    @asynccontextmanager
    async def _review_session(
        self, project_id: UUID, *, assisted_only: bool
    ) -> AsyncIterator[tuple[AsyncSession, WorkProject, dict[str, FrozenDraft]]]:
        action = "assisted_read" if assisted_only else "reveal"
        required = ("A0",) if assisted_only else ("H0", "A0")
        async with self._access(project_id, action, "reviewer") as (db, project):
            assisted = await db.scalar(
                select(WorkEvent.id)
                .where(
                    WorkEvent.project_id == project_id,
                    WorkEvent.action == "assisted",
                    WorkEvent.allowed.is_(True),
                )
                .limit(1)
            )
            seals = {
                s.arm: s
                for s in await db.scalars(
                    select(WorkFreeze).where(
                        WorkFreeze.project_id == project_id, WorkFreeze.arm.in_(required)
                    )
                )
            }
            allowed = (assisted is not None) == assisted_only and len(seals) == len(required)
            db.add(
                WorkEvent(
                    project_id=project_id, actor_id=self.actor_id, action=action, allowed=allowed
                )
            )
            if allowed:
                pair: dict[str, FrozenDraft] = {}
                for arm, seal in seals.items():
                    pair[arm] = await _load_frozen(db, project, seal)
                yield db, project, pair
                return
        raise PermissionError(_DENIED)
