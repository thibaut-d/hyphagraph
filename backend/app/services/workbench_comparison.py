"""Authorized, simulated comparisons. A checklist release never grants access to R text."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.workbench import WorkEvent, WorkFreeze, WorkProject
from app.schemas.workbench_comparison import Checklist, Comparison
from app.schemas.workbench_policy import PolicyInput
from app.schemas.workbench_project import FrozenDraft, Manifest
from app.services.workbench import Checked, check_draft, semantic_changes
from app.services.workbench_alignment import _topic, align
from app.services.workbench_project import Conflict, _digest, _load_frozen
from app.services.workbench_reading import WorkbenchReading

_RELEASE = "release_checklist"
_MATCH = "topic-roles.1"


def _checked(frozen: FrozenDraft, manifest: Manifest) -> dict[str, Checked]:
    return {
        r.assertion.revision_id: r
        for r in check_draft(frozen.edition.submission.draft, manifest.domain)
    }


async def _checklist(
    db: AsyncSession,
    project: WorkProject,
    manifest: Manifest,
    left: dict[str, Checked],
    right: dict[str, Checked],
    withdrawn: tuple[str, ...],
) -> Checklist | None:
    released = await db.scalar(
        select(WorkEvent.id)
        .where(
            WorkEvent.project_id == project.id,
            WorkEvent.action == _RELEASE,
            WorkEvent.allowed.is_(True),
        )
        .limit(1)
    )
    if not released:
        return None
    seal = await db.get(WorkFreeze, (project.id, "R"))
    if not seal:
        raise Conflict("missing reference seal")
    reference = await _load_frozen(db, project, seal)
    documents = {a.id: a.document_revision_id for a in manifest.anchors}
    gaps = []
    unresolved = []
    # Coverage measures presence in the original drafts, never absence caused by a filter.
    for key, expected in _checked(reference, manifest).items():
        if any(documents[a] in withdrawn for a in expected.assertion.anchor_ids):
            unresolved.append(key)
            continue
        candidates = [r for r in (*left.values(), *right.values()) if _topic(r) == _topic(expected)]
        if not candidates:
            gaps.append(key)
        elif not any(
            set(r.assertion.anchor_ids).intersection(expected.assertion.anchor_ids)
            and not semantic_changes(r, expected)
            for r in candidates
        ):
            unresolved.append(key)
    return Checklist(
        snapshot_id=seal.snapshot_id,
        digest=seal.digest,
        gaps=tuple(sorted(gaps)),
        unresolved=tuple(sorted(unresolved)),
    )


class WorkbenchComparison(WorkbenchReading):
    async def release_checklist(self, project_id: UUID) -> None:
        async with self._access(project_id, _RELEASE, "reference") as (db, _):
            if not await db.get(WorkFreeze, (project_id, "R")):
                raise Conflict("freeze reference first")
            db.add(
                WorkEvent(
                    project_id=project_id, actor_id=self.actor_id, action=_RELEASE, allowed=True
                )
            )

    async def record_assisted(
        self, project_id: UUID, machine: PolicyInput, *, expected: int
    ) -> int:
        async with self._review_session(project_id, assisted_only=True) as (db, project, arms):
            await self._record_arm(
                db,
                arms["A0"],
                Manifest.model_validate(project.manifest),
                PolicyInput.model_validate(machine),
                expected,
            )
            return expected + 1

    async def compare(
        self, project_id: UUID, scope: str, *, assisted_only: bool = False
    ) -> Comparison:
        async with self._review_session(project_id, assisted_only=assisted_only) as (
            db,
            project,
            arms,
        ):
            return await self._comparison(db, project, arms, scope)

    async def _comparison(
        self, db: AsyncSession, project: WorkProject, arms: dict[str, FrozenDraft], scope: str
    ) -> Comparison:
        assisted_only = "H0" not in arms
        manifest = Manifest.model_validate(project.manifest)
        machine = await self._read_locked(db, project, arms["A0"], "A0", scope)
        manual = None
        checklist = None
        groups = None
        version = manifest.comparison_version + "/" + _MATCH
        if not assisted_only:
            manual = await self._read_locked(db, project, arms["H0"], "H0", scope)
            if (
                manual.projection.number != machine.projection.number
                or manual.inputs.rules != machine.inputs.rules
            ):
                raise Conflict("inconsistent comparison round")
            left, right = _checked(arms["H0"], manifest), _checked(arms["A0"], manifest)
            checklist = await _checklist(
                db, project, manifest, left, right, machine.inputs.withdrawn_documents
            )
            groups = align(
                manual.projection.members,
                machine.projection.members,
                left,
                right,
                _digest([version, manual.projection.key, machine.projection.key]),
            )
        key = _digest(
            [
                version,
                manual.projection.key if manual else None,
                machine.projection.key,
                checklist.model_dump(mode="json") if checklist else None,
            ]
        )
        return Comparison(
            key=key,
            mode="assisted" if assisted_only else "independent",
            comparison_version=version,
            manual=manual.projection if manual else None,
            machine=machine.projection,
            manual_digest=arms["H0"].freeze.digest if manual else None,
            machine_digest=arms["A0"].freeze.digest,
            manual_decisions=manual.decisions if manual else (),
            machine_decisions=machine.decisions,
            alignments=groups,
            checklist=checklist,
        )
