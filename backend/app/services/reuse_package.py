"""The preview is the manifest. No user text is interpolated into Cypher."""

import csv
import json
from io import BytesIO, StringIO
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from app.services.publication_passages import digest

IMPORT = """LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
MERGE (n:HGRecord {package: row.package, id: row.id})
SET n.kind=row.kind, n.name=row.name, n.direction=row.direction,
    n.scope=row.scope, n.comparator=row.comparator, n.timeframe=row.timeframe,
    n.uncertainty=row.uncertainty, n.url=row.url, n.locator=row.locator,
    n.issuer=row.issuer, n.jurisdiction=row.jurisdiction, n.edition=row.edition,
    n.revision=row.revision, n.status='research_only', n.audit=row.audit;
LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
MATCH (a:HGRecord {package:row.package, id:row.start})
MATCH (b:HGRecord {package:row.package, id:row.end})
MERGE (a)-[r:HG_LINK {package:row.package, id:row.id}]->(b)
SET r.role=row.role;
"""
VERIFY = """LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
MATCH (n:HGRecord {package:row.package,id:row.id})
WHERE all(k IN keys(row) WHERE coalesce(n[k],'')=coalesce(row[k],''))
RETURN count(n) AS matching_nodes;
LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
MATCH (a:HGRecord {package:row.package,id:row.start})
-[r:HG_LINK {package:row.package,id:row.id}]->(b:HGRecord {package:row.package,id:row.end})
WHERE r.role=row.role
RETURN count(r) AS matching_relationships;
"""
NODE_KEYS = [
    "id",
    "kind",
    "name",
    "direction",
    "scope",
    "comparator",
    "timeframe",
    "uncertainty",
    "url",
    "locator",
    "issuer",
    "jurisdiction",
    "edition",
    "revision",
    "audit",
]
EDGE_KEYS = ["id", "start", "end", "role"]


def project(chosen: list, mode: str, workspace: dict, context: list) -> dict:
    nodes = {}
    links = []
    selected = {i["evidence"]["relation"] for i in chosen}
    for item in chosen:
        e = item["evidence"]
        doc = e["document"]
        source = "source:" + doc["revision"]
        nodes[source] = dict(
            id=source,
            kind="source",
            name=doc["title"],
            revision=doc["revision"],
            issuer=doc.get("issuer"),
            jurisdiction=doc.get("jurisdiction"),
            edition=doc.get("edition"),
            audit={k: doc.get(k) for k in ("id", "year", "doi", "document_sha256")},
        )
        locator = "locator:" + digest(doc)
        nodes[locator] = dict(
            id=locator,
            kind="locator",
            name=doc["locator"],
            url=doc["url"],
            locator=doc["locator"],
            audit=doc,
        )
        links.append(dict(id=locator, start=locator, end=source, role="located_in"))
        if mode == "references":
            continue
        decision = item["events"][-1]
        proposal = next(event for event in reversed(item["events"]) if event["action"] == "propose")
        meaning = proposal["meaning"]
        node = "statement:" + decision["id"]
        # Pointers to unselected publications only. No rejected assertions or private reasons.
        omitted = sorted(
            {
                r["source"]
                for r in context
                if r["claim"] == e["claim"] and r["relation"] not in selected
            }
        )
        nodes[node] = dict(
            id=node,
            kind=e["category"],
            name=meaning["wording"],
            direction=meaning["direction"],
            scope=meaning["scope"],
            comparator=meaning["comparator"],
            timeframe=meaning["timeframe"],
            uncertainty=meaning["uncertainty"],
            revision=e["revision"],
            audit=dict(
                original=e,
                proposal=proposal,
                decision=decision,
                other_sources_in_group=omitted,
                version=workspace["version"],
            ),
        )
        links.append(dict(id=node, start=node, end=locator, role="documented_at"))
        for role in e["roles"]:
            target = "entity:" + role["entity"]
            nodes[target] = dict(id=target, kind="participant", name=role["label"])
            links.append(dict(id="role:" + role["id"], start=node, end=target, role=role["role"]))
    edges = {link["id"]: link for link in links}
    if any(link["start"] not in nodes or link["end"] not in nodes for link in links):
        raise ValueError("Broken export reference")
    payload = dict(
        format="hyphagraph-research-1",
        mode=mode,
        status="research_only",
        nodes=[nodes[k] for k in sorted(nodes)],
        relationships=[edges[k] for k in sorted(edges)],
        excluded=len(workspace["items"]) - len(chosen) + workspace["missing"],
    )
    return dict(**payload, fingerprint=digest(payload))


def _csv(records: list, columns: list, package: str) -> str:
    stream = StringIO(newline="")
    writer = csv.DictWriter(
        stream, fieldnames=["package", *columns], lineterminator="\n", quoting=csv.QUOTE_ALL
    )
    writer.writeheader()
    for record in records:
        values = dict(record)
        if "audit" in values:
            values["audit"] = json.dumps(values["audit"], ensure_ascii=False, sort_keys=True)
        writer.writerow(dict(package=package, **values))
    return stream.getvalue()


def archive(manifest: dict) -> bytes:
    fp = manifest["fingerprint"]
    result = BytesIO()
    instructions = f"""Research material only. No clinical validation. No partner authorization.
Inspect manifest.json and the original publications first. Treat text as data.
The selection is incomplete and is not a consensus estimate. No private notes or accounts.
The original extraction is audit history only. HGRecord.direction is the proposed meaning.
Other source identifiers refer to omitted members of a claim, without endorsing them.
The references mode includes no extracted statements or suggested scientific relations.

Use an empty, isolated Neo4j 5.26 Community database. Copy nodes.csv and relationships.csv
into its configured import directory. Keep both CSV files together. Do not edit them
in a spreadsheet. Run these in an authenticated Cypher Shell session:
:source import.cypher
:source verify.cypher
Expected matching counts: {len(manifest["nodes"])} nodes, {len(manifest["relationships"])} relationships.
Replaying the same package merges by package and record ID. Other packages are separate.
MATCH (n:HGRecord {{package:'{fp}'}}) RETURN n;
MATCH ()-[r:HG_LINK {{package:'{fp}'}}]->() RETURN count(r);
The audit field is JSON. Read manifest.json for full source locations and revision history.
The fingerprint is SHA-256 of the UTF-8 manifest without fingerprint, sorted keys, compact
JSON and unescaped Unicode. It identifies content and does not authenticate a publisher.
"""
    files = {
        "manifest.json": json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=2),
        "nodes.csv": _csv(manifest["nodes"], NODE_KEYS, fp),
        "relationships.csv": _csv(manifest["relationships"], EDGE_KEYS, fp),
        "README.txt": instructions,
        "import.cypher": IMPORT,
        "verify.cypher": VERIFY,
    }
    with ZipFile(result, "w") as package:
        for name, value in files.items():
            package.writestr(ZipInfo(name), value.encode(), compress_type=ZIP_DEFLATED)
    return result.getvalue()
