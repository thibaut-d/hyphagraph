"""Opt-in import against a private, disposable Neo4j Community container only."""

import json
import os
import re
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_question import Answer
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_export import package_from_api, preview, rows, unpack

CONTAINER = os.getenv("KW10_TEST_CONTAINER", "")
pytestmark = pytest.mark.skipif(not CONTAINER, reason="isolated Neo4j Community required")


def docker(*args: str, stdin: str | None = None) -> str:
    result = subprocess.run(
        ["docker", *args],
        check=True,
        input=stdin,
        encoding="utf-8",
        stdout=subprocess.PIPE,
        timeout=140,
    )
    return result.stdout


def shell(query: str) -> str:
    return docker(
        "exec",
        "-i",
        CONTAINER,
        "cypher-shell",
        "--format",
        "plain",
        "--non-interactive",
        stdin=query + "\n",
    )


def verify(answer: Answer, files: dict[str, bytes]) -> None:
    graph = answer.graph
    assert graph and answer.key
    query = files["verify.cypher"].decode()
    data = shell(query)
    # Cypher Shell renders native values as one record per line, with escaped strings.
    nodes = {n.id: n for n in graph.nodes}
    edges = {e.id: e for e in graph.links}
    assert sorted(nodes) == json.loads(files["manifest.json"])["nodes"]
    assert sorted(edges) == json.loads(files["manifest.json"])["relationships"]
    assert len(data) > 0
    # Compare in the database to avoid depending on shell display of newlines or quotes.
    report = shell(f"""
    MATCH (n:HGNode {{projection_id:'{answer.key}'}}) RETURN count(n) AS nodes;
    MATCH ()-[r:HG_LINK {{projection_id:'{answer.key}'}}]->() RETURN count(r) AS links;
    """)
    assert report.split() == ["nodes", str(len(nodes)), "links", str(len(edges))]
    assert sorted(row["id"] for row in rows(files["nodes.csv"])) == sorted(nodes)
    assert sorted(row["id"] for row in rows(files["relationships.csv"])) == sorted(edges)
    for edge in rows(files["relationships.csv"]):
        expected = edges[edge["id"]]
        group = next(g for g in graph.groups if g.revision == expected.revision)
        assert (edge["from_id"], edge["to_id"], edge["audit_ref"]) == (
            expected.start,
            expected.end,
            expected.revision,
        )
        assert edge["source_ids"].split("|") == list(group.documents)
    result = shell("""
    LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
    MATCH (n:HGNode {projection_id:row.projection_id,id:row.id})
    WHERE n.name=row.name AND n.kind=row.kind AND n.audit_ref=row.audit_ref
      AND coalesce(n.operator,'')=coalesce(row.operator,'')
    RETURN count(n) AS nodes;
    LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
    MATCH (a:HGNode {projection_id:row.projection_id,id:row.from_id})
      -[r:HG_LINK {projection_id:row.projection_id,id:row.id}]->
      (b:HGNode {projection_id:row.projection_id,id:row.to_id})
    WHERE r.audit_ref=row.audit_ref AND r.predicate=row.predicate AND r.caption=row.caption
      AND r.source_ids=split(row.source_ids,'|') AND r.modality=row.modality
      AND r.scope=row.scope AND r.revision_url=row.revision_url
    RETURN count(r) AS links;
    """)
    assert result.split() == report.split()


async def test_real_import(db_session: AsyncSession, health: Domain, referral: Draft) -> None:
    assert re.fullmatch("[a-f0-9]{64}", CONTAINER)
    [container] = json.loads(docker("inspect", CONTAINER))
    assert container["Config"]["Labels"].get("hyphagraph.kw10") == "disposable"
    assert container["HostConfig"]["NetworkMode"] == "none"
    assert not container["HostConfig"]["PortBindings"]
    assert container["Config"]["Image"] == "neo4j:5.26.12-community"
    _, p, _, query, app = await preview(db_session, health, referral)
    first, full = await package_from_api(app, p, query)
    second, folded = await package_from_api(
        app, p, query.model_copy(update={"expanded": (), "locale": "en"})
    )
    assert first.key != second.key
    temp = Path(__file__).resolve().parents[2] / ".temp"
    temp.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=temp) as path:
        for index, (answer, package) in enumerate(((first, full), (second, folded), (first, full))):
            files = unpack(package)
            for name in ("nodes.csv", "relationships.csv"):
                (Path(path) / name).write_bytes(files[name])
            docker("cp", path + "/.", CONTAINER + ":/var/lib/neo4j/import/")
            if index != 2:
                shell(files["import.cypher"].decode() * 2)
            verify(answer, files)
