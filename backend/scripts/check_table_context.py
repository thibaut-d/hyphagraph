"""Source-bound context proposals. No writes, inferred numbers or automatic approvals."""

import hashlib
from xml.etree import ElementTree as ET

from scripts.benchmark_pain_tables import clean


def check_proposal(report: dict, source: bytes, proposal: dict) -> dict:
    """Bind model-selected verbatim spans to a single candidate for later review."""
    if set(proposal) != {"pmcid", "table", "row", "column", "spans"}:
        raise ValueError("Only addresses and supporting spans are accepted")
    if (
        proposal["pmcid"] != report["identifiers"]["pmcid"]
        or hashlib.sha256(source).hexdigest() != report["sha256"]
    ):
        raise ValueError("Source mismatch")
    table_id = proposal["table"]
    rows = [
        c
        for t in report["tables"]
        if t["id"] == table_id
        for c in t["cells"]
        if (c["row"], c["column"]) == (proposal["row"], proposal["column"])
    ]
    if len(rows) != 1 or rows[0]["status"] != "candidate":
        raise ValueError("No unique eligible numeric pair")
    root = ET.fromstring(source)
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    parents = {child: parent for parent in root.iter() for child in parent}
    for node in root.findall(".//sub-article") + root.findall(".//response"):
        parents[node].remove(node)
    wraps = [w for w in root.findall(".//table-wrap") if w.get("id") == table_id]
    if len(wraps) != 1:
        raise ValueError("Unresolved source table")
    table = wraps[0]
    locations = {"stub": rows[0]["stub"], "header": rows[0]["header"]}
    for kind in ("caption", "table-wrap-foot"):
        locations[kind] = " ".join(clean(x) for x in table.findall(kind))
    for i, p in enumerate(root.findall("./body//p"), 1):
        if not p.findall(".//table-wrap"):
            locations[f"p{i}"] = clean(p)
    required = {"arm", "visit", "instrument", "unit", "outcome"}
    spans = proposal["spans"]
    if not isinstance(spans, dict) or not spans or set(spans) - required:
        raise ValueError("Unknown or empty annotation")
    for field, span in spans.items():
        if not isinstance(span, dict) or set(span) != {"where", "quote"}:
            raise ValueError("Invalid span")
        where, quote = span["where"], span["quote"]
        if not isinstance(quote, str) or not quote.strip() or quote not in locations.get(where, ""):
            raise ValueError(f"Untraceable {field}")
    return {
        "proposal": proposal,
        "unresolved": sorted(required - set(spans)),
        "status": "requires review",
        "source_sha256": report["sha256"],
    }
