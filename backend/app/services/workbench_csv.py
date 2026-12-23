"""Versioned H0 interchange. A flat report alone cannot recreate a typed graph."""

import csv
import io
import json
from typing import Literal
from uuid import UUID

from pydantic import Field, TypeAdapter, ValidationError

from app.schemas.workbench import Assertion, Digest, Draft, Hold
from app.schemas.workbench_domain import Contract, Identifier, Text
from app.schemas.workbench_project import Edition, Manifest, PageResult, Submission
from app.services.workbench import check_draft
from app.services.workbench_project import WorkbenchProjectService, _coverage, _digest, _object
from app.services.workbench_review import _cell

FIELDS = ("external_id", "source_id", "page_or_section", "original_text", "kind", "structured")
_ASSERTION: TypeAdapter[Assertion] = TypeAdapter(Assertion)


class CsvFile(Contract):
    version: Literal["manual-csv.1"]
    manifest_digest: Digest
    snapshot: Identifier
    pages: tuple[PageResult, ...] = ()
    resolved: tuple[Identifier, ...] = ()
    # Canonical field -> partner column. No inferred or discarded columns.
    mapping: dict[str, Text] = Field(default_factory=lambda: {k: k for k in FIELDS})
    content: str = Field(max_length=4_000_000)


class Preview(Contract):
    lines: tuple[int, ...]
    pending: tuple[str, ...]
    coverage: tuple[str, ...]
    submission: Submission | None


def _wording(text: str) -> str:
    return "'" + text if text.startswith("'") else _cell(text)


def _flat(item: Assertion, anchors: dict[str, tuple[str, int]]) -> tuple[str, ...]:
    if any(key not in anchors for key in item.anchor_ids):
        raise ValueError("unselected anchor")
    source, page = anchors[item.anchor_ids[0]]
    return item.assertion_id, source, str(page), _wording(item.original_wording), item.kind


def _locators(manifest: Manifest) -> dict[str, tuple[str, int]]:
    return {a.id: (a.document_revision_id, a.page) for a in manifest.anchors}


def _encode(manifest: Manifest, submission: Submission) -> CsvFile:
    stream = io.StringIO(newline="")
    writer = csv.writer(stream, quoting=csv.QUOTE_ALL)
    writer.writerow(FIELDS)
    anchors = _locators(manifest)
    for item in submission.draft.assertions:
        writer.writerow((*_flat(item, anchors), item.model_dump_json()))
    return CsvFile(
        version="manual-csv.1",
        manifest_digest=_digest(manifest.model_dump(mode="json")),
        snapshot=submission.draft.snapshot_id,
        pages=submission.pages,
        resolved=submission.resolved_anchor_ids,
        content=stream.getvalue(),
    )


def _stage(project_id: UUID, manifest: Manifest, file: CsvFile) -> Preview:
    if file.manifest_digest != _digest(manifest.model_dump(mode="json")):
        raise ValueError("foreign or changed manifest")
    fields = file.mapping
    if set(fields) not in (set(FIELDS), set(FIELDS[:-1])) or len(set(fields.values())) != len(
        fields
    ):
        raise ValueError("invalid or ambiguous column mapping")
    reader = csv.reader(io.StringIO(file.content.removeprefix("\ufeff"), newline=""), strict=True)
    header = next(reader, [])
    if set(header) != set(fields.values()) or len(header) != len(fields):
        raise ValueError("duplicate, missing or unmapped CSV column")
    anchors = _locators(manifest)
    lines: list[int] = []
    pending: list[str] = []
    assertions: list[Assertion] = []
    ids: set[str] = set()
    revisions: set[str] = set()
    for values in reader:
        line = reader.line_num
        lines.append(line)
        if len(values) != len(header):
            raise ValueError(f"line {line}: wrong column count")
        row = dict(zip(header, values, strict=True))
        flat = tuple(row[fields[k]] for k in FIELDS[:-1])
        if not flat[0].strip() or flat[0] in ids:
            raise ValueError(f"line {line}: missing or duplicate external ID")
        ids.add(flat[0])
        raw = row[fields["structured"]] if "structured" in fields else ""
        if not raw.strip():
            pending.append(f"line {line}: manual structuring required")
            continue
        try:
            item = _ASSERTION.validate_python(json.loads(raw, object_pairs_hook=_object))
            if item.origin == "extracted" or item.revision_id in revisions:
                raise ValueError("invalid origin or duplicate revision")
            if _flat(item, anchors) != flat:
                raise ValueError("flat columns differ from structured assertion or source")
        except ValidationError as exc:
            raise ValueError(
                f"line {line}: invalid assertion {exc.errors(include_input=False)[0]['loc']}"
            ) from exc
        except ValueError as exc:
            raise ValueError(f"line {line}: {exc}") from exc
        assertions.append(item)
        revisions.add(item.revision_id)
    if not lines:
        raise ValueError("no CSV statements")
    if pending:
        return Preview(lines=tuple(lines), pending=tuple(pending), coverage=(), submission=None)
    draft = Draft(
        project_id=f"project:{project_id}",
        snapshot_id=file.snapshot,
        domain_id=manifest.domain.id,
        domain_version=manifest.domain.version,
        documents=manifest.documents,
        anchors=manifest.anchors,
        assertions=tuple(assertions),
    )
    try:
        checked = check_draft(draft, manifest.domain)
    except ValueError as exc:
        raise ValueError(f"lines {lines}: invalid graph: {exc}") from exc
    submission = Submission(draft=draft, pages=file.pages, resolved_anchor_ids=file.resolved)
    gaps = list(_coverage(manifest, submission))
    for line, result in zip(lines, checked, strict=True):
        if isinstance(result.scope, Hold):
            gaps.append(f"line {line}: {result.scope.reason} {result.scope.field}")
    return Preview(lines=tuple(lines), pending=(), coverage=tuple(gaps), submission=submission)


class ManualCsv(WorkbenchProjectService):
    async def export_csv(self, project_id: UUID, number: int | None = None) -> CsvFile:
        edition = await self.read(project_id, "H0", number)
        async with self._access(project_id, "csv:export", "author") as (_, project):
            return _encode(Manifest.model_validate(project.manifest), edition.submission)

    async def preview_csv(self, project_id: UUID, file: CsvFile) -> Preview:
        async with self._access(project_id, "csv:preview", "author") as (_, project):
            try:
                return _stage(project_id, Manifest.model_validate(project.manifest), file)
            except csv.Error as exc:
                raise ValueError(f"invalid CSV: {exc}") from exc

    async def import_csv(self, project_id: UUID, file: CsvFile, *, expected: int) -> Edition:
        preview = await self.preview_csv(project_id, file)
        if preview.submission is None:
            raise ValueError("manual structuring required before import")
        manifest = await self.manifest(project_id)
        return await self.import_manual(
            project_id,
            json.dumps(
                {
                    "schema_version": manifest.schema_version,
                    "submission": preview.submission.model_dump(mode="json"),
                }
            ),
            expected=expected,
        )
