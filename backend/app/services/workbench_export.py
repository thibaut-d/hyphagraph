"""Generate and validate the exact authorized documentary selection for Neo4j."""

import csv
import io
import json
from hashlib import sha256
from uuid import UUID
from zipfile import BadZipFile, ZipFile, ZipInfo

from app.schemas.workbench_domain import unique
from app.schemas.workbench_project import Manifest
from app.schemas.workbench_question import Answer, Selection
from app.services import workbench_cypher as scripts
from app.services.workbench_project import Conflict
from app.services.workbench_question import WorkbenchQuestion, resolve_choice


def _csv(rows: list[dict[str, str]]) -> bytes:
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=list(rows[0]), quoting=csv.QUOTE_ALL)
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue().encode()


def _json(data: object) -> bytes:
    return json.dumps(data, ensure_ascii=False, sort_keys=True, allow_nan=False).encode()


def package_files(answer: Answer, manifest: Manifest) -> dict[str, bytes]:
    graph, key = answer.graph, answer.key
    if graph is None or not key or answer.state != "ready":
        raise Conflict("empty or incomplete selection")
    unique((n.id for n in graph.nodes), "node")
    unique((e.id for e in graph.links), "edge")
    unique((g.revision for g in graph.groups), "audit reference")
    nodes = {n.id: n for n in graph.nodes}
    groups = {g.revision: g for g in graph.groups}
    if set(nodes) != {v for e in graph.links for v in (e.start, e.end)}:
        raise Conflict("orphan endpoint")
    if set(groups) != {e.revision for e in graph.links} or any(
        n.revision not in groups for n in nodes.values()
    ):
        raise Conflict("orphan audit reference")
    labels = {c.id: c.label for c in manifest.domain.concepts}
    labels.update({p.id: p.label for p in manifest.domain.predicates})
    captions = (
        {"requires": "Condition", "option": "Option", "attachment": "Document associé"}
        if answer.selection.locale == "fr"
        else {"requires": "Prerequisite", "option": "Option", "attachment": "Associated document"}
    )
    docs = {d.revision_id: d for d in manifest.documents}
    anchors = {a.id: a for a in manifest.anchors}
    selected = sorted({d for g in graph.groups for d in g.documents})
    audit = {}
    for group in graph.groups:
        if not group.anchors or {anchors[a].document_revision_id for a in group.anchors} != set(
            group.documents
        ):
            raise Conflict("unbound source")
        audit[group.revision] = {
            **group.model_dump(mode="json"),
            "state": "simulation",
            "derivation": "documentary",
            "locations": [
                anchors[a].model_dump(mode="json", exclude={"location"}) for a in group.anchors
            ],
        }
    vertices = [
        dict(
            projection_id=key,
            id=n.id,
            kind=n.role,
            name=labels[n.concept],
            operator=graph.choice
            if n.role == "choice"
            else graph.guard
            if n.role == "condition"
            else "",
            audit_ref=n.revision,
        )
        for n in graph.nodes
    ]
    links = [
        dict(
            projection_id=key,
            id=edge.id,
            from_id=edge.start,
            to_id=edge.end,
            predicate=edge.predicate,
            caption=captions[edge.predicate],
            scope=answer.selection.evidence_scope,
            modality=graph.modality,
            state="simulation",
            disagreement_count="",
            source_ids="|".join(groups[edge.revision].documents),
            audit_ref=edge.revision,
            revision_url="audit.json#/" + edge.revision,
        )
        for edge in graph.links
    ]
    sources = [
        dict(
            id=k,
            issuer=docs[k].issuer,
            jurisdiction=docs[k].jurisdiction,
            language=docs[k].language,
            digest=docs[k].document_digest,
        )
        for k in selected
    ]
    files = {
        "nodes.csv": _csv(vertices),
        "relationships.csv": _csv(links),
        "sources.csv": _csv(sources),
        "audit.json": _json(audit),
        "import.cypher": scripts.IMPORT.encode(),
        "verify.cypher": scripts.VERIFY.replace("@KEY@", key).encode(),
        "examples.cypher": scripts.EXAMPLES.replace("@KEY@", key).encode(),
        "README.md": scripts.README.encode(),
        "hyphagraph.grass": scripts.STYLE.encode(),
    }
    files["manifest.json"] = _json(
        {
            "schema": "hg-choice.1",
            "projection_id": key,
            "simulation": True,
            "question": answer.question,
            "selection": answer.selection.model_dump(mode="json"),
            "domain": manifest.domain.id,
            "domain_version": manifest.domain.version,
            "dictionary_version": manifest.dictionary_version,
            "policy": answer.policy_version,
            "round": answer.round,
            "omissions": [o.model_dump(mode="json") for o in answer.omitted],
            "choice": graph.model_dump(mode="json", exclude={"nodes", "links", "groups"}),
            "nodes": sorted(nodes),
            "relationships": sorted(e.id for e in graph.links),
            "counts": {"nodes": len(nodes), "relationships": len(links), "sources": len(sources)},
            "sha256": {name: sha256(data).hexdigest() for name, data in files.items()},
        }
    )
    return files


def package_bytes(files: dict[str, bytes]) -> bytes:
    output = io.BytesIO()
    with ZipFile(output, "w") as archive:
        for name, data in sorted(files.items()):
            archive.writestr(ZipInfo(name), data)
    return output.getvalue()


def validate_package(payload: bytes, expected: dict[str, bytes]) -> None:
    """Compare every byte to the reauthorized projection, including the import script."""
    try:
        with ZipFile(io.BytesIO(payload)) as archive:
            if sorted(archive.namelist()) != sorted(expected):
                raise Conflict("unexpected package members")
            for name, data in expected.items():
                if archive.getinfo(name).file_size != len(data) or archive.read(name) != data:
                    raise Conflict("mismatched package or checksum")
    except BadZipFile as exc:
        raise Conflict("invalid package") from exc


class WorkbenchExport(WorkbenchQuestion):
    async def download(
        self,
        project_id: UUID,
        selection: Selection,
        expected_key: str,
        *,
        verify: bytes | None = None,
    ) -> bytes:
        async with self._revealed(project_id) as (db, project, pair):
            manifest = Manifest.model_validate(project.manifest)
            frozen = pair.manual if selection.arm == "H0" else pair.machine
            reading = await self._read_locked(
                db, project, frozen, selection.arm, selection.evidence_scope
            )
            answer = resolve_choice(selection, reading, manifest.question)
            if answer.key != expected_key:
                raise Conflict("stale or foreign projection")
            files = package_files(answer, manifest)
            if verify is not None:
                validate_package(verify, files)
            return package_bytes(files)
