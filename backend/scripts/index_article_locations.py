"""Build or replay compact pointers from an operator snapshot and trusted local PMC JATS."""

import argparse
import hashlib
import json
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID
from xml.etree import ElementTree as ET

from app.schemas.passage import ArticleCoordinate, ArticleIndex
from app.services.abstract_location import (
    HEADER,
    WITH_TRANSCRIPT,
    candidate_text,
    imported_abstract,
)
from app.services.publication_passages import ARTICLES, digest, scientific_key
from app.utils.relation_context import split_relation_context_payload
from scripts.verify_publication_passages import normalized


@dataclass(frozen=True)
class Block:
    kind: str
    anchor: str
    position: int
    text: str
    cells: tuple[str, ...] = ()
    label: str | None = None
    columns: tuple[int | None, ...] = ()
    headers: tuple[str, ...] = ()
    preceding: str | None = None


def short_label(node):
    if node is not None and 0 < len(text := normalized(node)) <= 72:
        return text
    return None


def grid(rows):
    """Expand spans to map each XML cell to its visual column. Fail closed on ragged grids."""
    occupied = {}
    result = []
    width = None
    for i, row in enumerate(rows):
        columns = []
        col = 1
        for cell in row:
            try:
                w, h = int(cell.get("colspan", "1")), int(cell.get("rowspan", "1"))
            except ValueError:
                return None
            if not (1 <= w <= 256 and 1 <= h <= len(rows) - i):
                return None
            while occupied.get(col, 0) > i:
                col += 1
            if col + w > 257 or any(occupied.get(c, 0) > i for c in range(col, col + w)):
                return None
            for c in range(col, col + w):
                occupied[c] = i + h
            columns.append(col if w == h == 1 else None)
            col += w
        active = {c for c, end in occupied.items() if end > i}
        if (
            not active
            or active != set(range(1, len(active) + 1))
            or width not in (None, len(active))
        ):
            return None
        width = len(active)
        result.append(tuple(columns))
    return width, result


def table_blocks(node, anchor):
    if len(node.findall("table/tbody")) != 1:
        return
    rows = node.findall("table/tbody/tr")
    body = grid(rows)
    headings = node.findall("table/thead/tr")
    head = grid(headings) if headings else None
    headers = {}
    if body and head and head[0] == body[0]:
        for col, cell in zip(head[1][-1], headings[-1], strict=True):
            if col:
                headers[col] = short_label(cell)
    previous = None
    for i, row in enumerate(rows):
        cells = tuple(map(normalized, row))
        line = " ".join(" | ".join(cells).split())
        columns = body[1][i] if body else ()
        yield Block(
            "row",
            anchor,
            i + 1,
            line,
            cells,
            short_label(node.find("label")),
            columns,
            tuple(headers.get(c) or "" for c in columns),
            previous,
        )
        labels = [v for v in cells if v]
        previous = labels[0] if len(labels) == 1 and len(labels[0]) <= 72 else None


def blocks(article: ET.Element):
    """Use physical XML rows and direct paragraphs, never image pixels or nested tables."""
    ids = Counter(n.get("id") for n in article.iter() if n.get("id"))
    for tag, path, kind in [
        ("sec", "p", "paragraph"),
        ("fig", "caption/p", "caption"),
        ("table-wrap", "table/tbody/tr", "row"),
    ]:
        for node in article.iter(tag):
            anchor = node.get("id", "")
            if ids[anchor] != 1 or not re.fullmatch(r"[A-Za-z0-9._:-]+", anchor):
                anchor = ""
            if tag == "table-wrap":
                yield from table_blocks(node, anchor)
                continue
            if tag == "fig" and len(node.findall("caption")) != 1:
                anchor = ""
            for position, element in enumerate(node.findall(path), 1):
                if not any(
                    element.find(".//" + k) is not None for k in ("table-wrap", "fig", "table")
                ):
                    yield Block(
                        kind,
                        anchor,
                        position,
                        normalized(element),
                        label=short_label(node.find("title" if kind == "paragraph" else "label")),
                    )


def locate(parts: list[Block], note: str, statistic: str):
    """Find a whole sentence or row, including the recorded statistic, exactly once."""
    text = " ".join(note.split())
    stat = " ".join(statistic.split())
    if len(stat) < 8 or len(re.findall(r"\d+(?:\.\d+)?", stat)) < 2 or stat not in text:
        return "missing", None
    hits = []
    for part in parts:
        if stat not in part.text:
            continue
        if part.kind == "row":
            # Require all cells, including the row label. Multiple estimates in one
            # row may share a locator but only an exact cell can get a column.
            pieces = [part.text] if len(part.cells) >= 3 and part.cells[0] else []
        else:
            pieces = re.split(r"(?<=[.!?])\s+", part.text)
        for quote in pieces:
            if stat not in quote or quote not in text:
                continue
            prior, _, after = quote.partition(stat)
            if (stat[0].isdigit() and re.search(r"[\d.−–‐+-]$", prior)) or (
                stat[-1].isdigit() and re.match(r"\d|\.\d", after)
            ):
                continue
            if part.kind == "row":
                if len(quote) < 24:
                    continue
            elif not candidate_text({"assertion_text": quote}):
                continue
            if part.text.count(quote) != 1 or text.count(quote) != 1 or quote.count(stat) != 1:
                return "ambiguous", None
            hits.append((part, quote))
    if len(hits) > 1:
        return "ambiguous", None
    if not hits or not hits[0][0].anchor:
        return "missing", None
    part, quote = hits[0]
    if any(quote in other.text for other in parts if other is not part):
        return "ambiguous", None
    offset = text.index(quote)
    if part.kind == "row":
        if (offset and text[offset - 1] != " ") or text[offset + len(quote) :].strip(". "):
            return "missing", None
    column = header = None
    if part.columns and part.cells.count(stat) == 1:
        cell = part.cells.index(stat)
        column = part.columns[cell]
        header = part.headers[cell] or None
    return part.kind, ArticleCoordinate(
        kind=part.kind,
        block=part.anchor,
        position=part.position,
        column=column,
        start=part.text.index(quote),
        note_start=offset,
        length=len(quote),
        excerpt_sha256=digest(quote),
        label=part.label,
        column_label=header,
        preceding_label=part.preceding,
    )


def identifiers(article: ET.Element):
    meta = article.findall("front/article-meta")
    if len(meta) != 1:
        return {}
    ids = {}
    for tag in ("pmid", "pmcid", "doi"):
        items = meta[0].findall(f"article-id[@pub-id-type='{tag}']")
        if len(items) != 1 or not items[0].text:
            return {}
        ids[tag] = items[0].text
    return ids


def publication(article, document, raw_sha, counters):
    ids = identifiers(article)
    title, _, _ = document["document_text"].partition(HEADER)
    titles = article.findall("front/article-meta/title-group/article-title")
    pmid = str(document["pmid"])
    if (
        not ids
        or ids["pmid"] != pmid
        or ids["doi"] != document["metadata"].get("doi")
        or len(titles) != 1
        or normalized(titles[0]).rstrip(".") != title.rstrip(".")
    ):
        counters["identity_rejected"] += 1
        return None
    revision = UUID(document["source_revision_id"])
    abstract = imported_abstract(
        revision=revision,
        url=f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
        metadata=document["metadata"],
        title=title,
        filename=WITH_TRANSCRIPT,
        prefix=document["document_text"],
    )
    if not abstract or abstract.pmcid != ids["pmcid"]:
        counters["attribution_rejected"] += 1
        return None
    counters["eligible_editions"] += 1
    entry = ArticleIndex(
        pmcid=ids["pmcid"],
        doi=ids["doi"],
        title_sha256=digest(title),
        document_sha256=raw_sha,
        matches={},
        ambiguous=[],
    )
    parts = list(blocks(article))
    for row in document["relations"]:
        scope, evidence = split_relation_context_payload(row["scope"])
        note = candidate_text(evidence)
        if (
            not note
            or not abstract.transcription_ref(note, revision)
            or abstract.locate(note, revision)
        ):
            continue
        key = scientific_key(
            row["kind"],
            row["direction"],
            scope,
            evidence,
            [(r["role"], r.get("slug") or "") for r in row["roles"]],
        )
        stat = evidence.get("statistical_support")
        result, point = locate(parts, note, stat if isinstance(stat, str) else "")
        counters[result] += 1
        if result == "ambiguous":
            entry.ambiguous.append(key)
        if point:
            entry.matches[key] = point
            if point.column:
                counters["exact_cell"] += 1
    entry.ambiguous = sorted(set(entry.ambiguous))
    return entry


def load(path):
    raw = path.read_bytes()
    root = ET.fromstring(raw)
    articles = [root] if root.tag == "article" else root.findall("article")
    if len(articles) != 1 or articles[0].find(".//sub-article") is not None:
        return None
    return articles[0], hashlib.sha256(raw).hexdigest()


def build(snapshot, inputs):
    docs = {str(d["pmid"]): d for d in map(json.loads, snapshot.open(encoding="utf-8"))}
    paths = {p for item in inputs for p in (item.rglob("*.xml") if item.is_dir() else [item])}
    stats = Counter(files=len(paths))
    editions = defaultdict(dict)
    for path in sorted(paths):
        source = load(path)
        if not source:
            stats["unsupported_xml"] += 1
            continue
        article, sha = source
        pmid = identifiers(article).get("pmid")
        if pmid in docs:
            editions[pmid][sha] = path
        else:
            stats["no_identity_in_snapshot"] += 1
    output = {}
    for pmid, files in editions.items():
        if len(files) != 1:
            stats["edition_collision"] += 1
            continue
        article, sha = load(next(iter(files.values())))
        entry = publication(article, docs[pmid], sha, stats)
        if entry and (entry.matches or entry.ambiguous):
            output[pmid] = entry.model_dump(exclude_none=True)
    return output, stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("inputs", nargs="+", type=Path)
    parser.add_argument("--write", type=Path, help="Explicit output. Default is read-only replay.")
    args = parser.parse_args()
    output, stats = build(args.snapshot, args.inputs)
    print(json.dumps(dict(stats, indexed_editions=len(output)), sort_keys=True))
    if not output:
        raise ValueError("No matching editions")
    if args.write:
        args.write.write_text(json.dumps(output, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    elif output != json.loads(ARTICLES.read_bytes()):
        raise ValueError("Article index does not match replayed snapshot and editions")


if __name__ == "__main__":
    main()
