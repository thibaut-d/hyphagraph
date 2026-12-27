"""Replay selected documentary anchors against trusted local PMC JATS editions.

Run from backend with python -m scripts.verify_article_candidates <JATS directory>.
This verifies an existing selection. It does not select or interpret results.
"""

import argparse
import hashlib
import json
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET

from app.schemas.passage import ArticleCandidateEntry
from app.services.publication_passages import candidate_index, digest
from scripts.index_article_locations import identifiers
from scripts.verify_publication_passages import normalized


def verify(entry: ArticleCandidateEntry, raw: bytes) -> None:
    point = entry.candidate
    if hashlib.sha256(raw).hexdigest() != point.document_sha256:
        raise ValueError(f"{entry.pmid}: JATS edition changed")
    root = ET.fromstring(raw)
    if root.tag == "pmc-articleset":
        (root,) = root.findall("article")
    if root.tag != "article" or identifiers(root) != {
        "pmid": entry.pmid,
        "pmcid": entry.pmcid,
        "doi": entry.doi,
    }:
        raise ValueError(f"{entry.pmid}: publication mismatch")
    blocks = [node for node in root.iter() if node.get("id") == point.block]
    if len(blocks) != 1:
        raise ValueError(f"{entry.pmid}: missing or ambiguous block")
    block = blocks[0]
    if point.kind == "paragraph" and block.tag == "sec":
        rows = block.findall("p")
        heading = block.find("title")
    elif point.kind == "row" and block.tag == "table-wrap":
        # Count physical body rows across the anchored wrapper, including
        # alternatives. Never assign a column by interpreting a table layout.
        if block.find(".//table//table") is not None:
            raise ValueError(f"{entry.pmid}: nested table")
        rows = block.findall(".//tbody/tr")
        heading = block.find("caption")
    else:
        raise ValueError(f"{entry.pmid}: wrong block kind")
    label = normalized(heading) if heading is not None else ""
    if point.label != (label or None):
        raise ValueError(f"{entry.pmid}: heading mismatch")
    if point.position > len(rows):
        raise ValueError(f"{entry.pmid}: position missing")
    if point.preceding_label is not None:
        # A recorded comparison heading must be the nearest single-cell row
        # above the target. Never infer the treatment from an adjacent column.
        prior = next(
            (normalized(item) for item in reversed(rows[: point.position - 1]) if len(item) == 1),
            None,
        )
        if point.kind != "row" or point.preceding_label != prior:
            raise ValueError(f"{entry.pmid}: comparison heading mismatch")
    row = rows[point.position - 1]
    text = (
        normalized(row)
        if point.kind == "paragraph"
        else " ".join(" | ".join(normalized(cell) for cell in row).split())
    )
    context = text[entry.context_start : entry.context_start + entry.context_length]
    if len(context) != entry.context_length or digest(context) != point.context_sha256:
        raise ValueError(f"{entry.pmid}: original context changed")
    excerpt = text[point.start : point.start + point.length]
    if (
        context.count(excerpt) != 1
        or excerpt != point.excerpt
        or digest(excerpt) != point.excerpt_sha256
    ):
        raise ValueError(f"{entry.pmid}: missing or ambiguous excerpt")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    editions = defaultdict(list)
    for entry in candidate_index().values():
        editions[entry.candidate.document_sha256].append(entry)
    pending = dict(editions)
    for path in args.directory.rglob("*.xml"):
        raw = path.read_bytes()
        for entry in pending.pop(hashlib.sha256(raw).hexdigest(), []):
            verify(entry, raw)
        if not pending:
            break
    if pending:
        raise ValueError(f"Missing original editions: {sorted(pending)}")
    print(json.dumps({"editions": len(editions), "candidates": len(candidate_index())}))


if __name__ == "__main__":
    main()
