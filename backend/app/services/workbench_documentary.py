"""Documentary material from one current reading. No individual answers or score execution."""

from typing import Literal
from uuid import UUID

from app.schemas.workbench import Assertion, Digest, Finding, Instrument, Rule, Step
from app.schemas.workbench_domain import Contract, Identifier, Text
from app.schemas.workbench_policy import ReadingArm
from app.services.workbench_project import Conflict
from app.services.workbench_reading import WorkbenchReading


class SequenceDescription(Contract):
    rule: Rule
    steps: tuple[Step, ...]


class Extract(Contract):
    revision: Identifier
    documents: tuple[Identifier, ...]
    anchors: tuple[Identifier, ...]
    kind: Text
    wording: Text
    direction: Text | None
    admission: Text
    verified: bool
    approved: bool


class DocumentaryIndex(Contract):
    purpose: Literal["documentary_only"] = "documentary_only"
    key: Digest
    scope: Identifier
    instruments: tuple[Instrument, ...]
    sequences: tuple[SequenceDescription, ...]
    extracts: tuple[Extract, ...] | None
    contested_scopes: tuple[Identifier, ...]


class WorkbenchDocuments(WorkbenchReading):
    async def describe(
        self,
        project_id: UUID,
        arm: ReadingArm,
        scope: str,
        expected_key: str,
        *,
        include_extracts: bool = False,
    ) -> DocumentaryIndex:
        view = await self.export(project_id, arm, scope, expected_key=expected_key)
        members: dict[str, Assertion] = {m.assertion.revision_id: m.assertion for m in view.members}
        sequences = []
        instruments = []
        extracts = []
        for member in view.members:
            item = member.assertion
            if isinstance(item, Instrument):
                instruments.append(item)
            if isinstance(item, Rule):
                steps = []
                for key in item.ordered_steps:
                    step = members.get(key)
                    if not isinstance(step, Step):
                        raise Conflict("sequence has an unavailable step")
                    steps.append(step)
                sequences.append(SequenceDescription(rule=item, steps=tuple(steps)))
            if include_extracts:
                extracts.append(
                    Extract(
                        revision=item.revision_id,
                        documents=member.documents,
                        anchors=item.anchor_ids,
                        kind=item.kind,
                        wording=item.original_wording,
                        direction=item.direction if isinstance(item, Finding) else None,
                        admission=member.admission,
                        verified=member.verified,
                        approved=member.approved,
                    )
                )
        return DocumentaryIndex(
            key=view.key,
            scope=view.evidence_scope,
            instruments=tuple(instruments),
            sequences=tuple(sequences),
            extracts=tuple(extracts) if include_extracts else None,
            contested_scopes=tuple(
                e.scope_id for e in view.estimates if e.opposing_directions or e.contested_pool
            ),
        )
