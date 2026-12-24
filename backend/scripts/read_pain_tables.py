"""ALG-10. Offline JATS measurement candidates and review flags. No clinical use."""

import argparse
import hashlib
import json
import re
from collections import Counter
from copy import deepcopy
from pathlib import Path
from xml.etree import ElementTree as ET

from scripts.benchmark_pain_tables import NUM, OTHER, PAIR, RATING, SD, UNSAFE, clean, grid

EXCLUDE = re.compile(
    r"\b(?:difficulty|work|nausea|itch|stress|discomfort|disability|mood|"
    r"quality of life|global assessment|expectancy|expectation|tension|"
    r"pain duration|pain threshold|tenderness|function|frequency|dizziness)\b",
    re.I,
)
CHANGE = re.compile(
    r"(?:[Δ∆]|\b(?:changes?|differences?|reduction|improvement|vs\.?|delta|effect size)\b)", re.I
)
VISIT = re.compile(
    r"\b(?:baseline|pre(?:[- ]?treatment)?|post(?:[- ]?treatment)?|after|before|"
    r"follow[- ]?up|t\d+|(?:week|month|day|hour)s?\s*\d+|\d+\s*(?:weeks?|months?|days?|hours?|wk|mo))\b",
    re.I,
)
SCALE_UNIT = re.compile(r"\b(?:mm|cm|0\s*[-–−]\s*(?:10|100))\b", re.I)
NUMBER = re.compile(NUM)
STATS = re.compile(r"^(?:mean|sd|standard deviation)\b", re.I)


def table_grid(table: ET.Element):
    """Use the frozen span checks, keeping original footnote targets by coordinate."""
    copy = deepcopy(table)
    links = deepcopy(table)
    for cell, link in zip(copy.iter(), links.iter(), strict=True):
        if cell.tag not in ("th", "td"):
            continue
        targets = []
        for x in cell.iter("xref"):
            if x.get("ref-type") in {"fn", "table-fn"}:
                targets.append(x.get("rid") or clean(x))
        link.text = " ".join(targets)
        for node in link.iter():
            if node is not link:
                node.text = node.tail = ""
        if targets:
            for x in cell.iter("xref"):
                if x.get("ref-type") in {"fn", "table-fn"} and re.match(r"^\d", x.tail or ""):
                    raise ValueError("footnote interrupts number")
                if x.get("ref-type") in {"fn", "table-fn"}:
                    for node in x.iter():
                        node.text = ""
                        if node is not x:
                            node.tail = ""
    rows, start = grid(copy)
    refs, _ = grid(links)
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            if refs[r][c]:
                row[c] = value.rstrip(" ,")
    return rows, start, refs


def header(rows, col):
    return " / ".join(dict.fromkeys(row[col] for row in rows if row[col]))


def aligned(left: str, right: str) -> bool:
    a, _, mean = left.rpartition(" / ")
    b, _, sd = right.rpartition(" / ")
    return a == b and mean.lower() == "mean" and SD.fullmatch(sd) is not None


def numbers(row, heads, col, paired_headers, stub):
    pair = PAIR.fullmatch(row[col])
    if pair:
        return pair[1], pair[2] or pair[3], col
    if (
        col + 1 < len(row)
        and aligned(heads[col], heads[col + 1])
        and NUMBER.fullmatch(row[col])
        and NUMBER.fullmatch(row[col + 1])
    ):
        return row[col], row[col + 1], col + 1
    # Mean and parenthesized SD below the same two-column arm heading.
    if (
        col in paired_headers
        and NUMBER.fullmatch(row[col])
        and re.search(r"\bmean\s*\(\s*SD\s*\)", stub, re.I)
        and (spread := re.fullmatch(rf"\(\s*({NUM})\s*\)", row[col + 1]))
    ):
        return row[col], spread[1], col + 1
    return None


def row_labels(row, previous, *, contextual=False):
    """Carry a scale only through its adjacent statistical or blank-leading rows."""
    first = row[0]
    if first and not STATS.match(first) and not VISIT.match(first.replace("_", " ")):
        previous = first if RATING.search(first) else ""
    if not any(row):
        previous = ""
    labels = [previous] if previous and first != previous else []
    for value in row:
        numeric_arm = contextual and re.match(r"^\d+\s+(?:group|arm)\b", value, re.I)
        if re.match(r"^[<>≤≥±+-]?\s*[\d.]", value) and not VISIT.match(value) and not numeric_arm:
            break
        if value:
            labels.append(value)
    return previous, " / ".join(labels)


def caption_rating(caption: str) -> str:
    """Accept an unambiguous single pain scale, never a multi-outcome caption."""
    matches = RATING.findall(caption)
    if len(matches) != 1 or OTHER.search(caption) or EXCLUDE.search(caption):
        return ""
    if not re.search(
        r"\bpain(?: intensity)? (?:obtained by|on|measured by|using) (?:the )?(?:NRS|VAS|NPRS)\b"
        r"|\b(?:NRS|VAS|NPRS) (?:for |of )?pain\b",
        caption,
        re.I,
    ):
        return ""
    return matches[0]


def contrast(context: str, caption: str, grouped: bool) -> bool:
    if CHANGE.search(context):
        return True
    # A mixed table can report both levels and contrasts. Only explicit
    # before/after axes can override the caption, never a local change label.
    if (
        grouped
        and re.search(r"\bbefore and after\b", caption, re.I)
        and re.search(r"(?:^| / )(before|after)(?: / | |$)", context, re.I)
    ):
        return False
    return bool(
        re.search(r"\b(?:change|difference)s? (?:from|between|in scores from)\b", caption, re.I)
    )


def inspect(wrap, *, contextual=False, grouped=False):
    tables = wrap.findall(".//table")
    report = {"id": wrap.get("id"), "cells": [], "excluded": []}
    if len(tables) != 1:
        return {**report, "status": "no unique text table"}
    try:
        rows, start, refs = table_grid(tables[0])
    except ValueError as exc:
        return {**report, "status": str(exc)}
    if not start:
        # Some publishers encode a statistical header as a regular body row.
        if (
            len(rows) < 2
            or not re.fullmatch(r"measure|outcome|variable|parameter", rows[0][0], re.I)
            or not any(SD.search(h) and re.search(r"\bmean\b", h, re.I) for h in rows[0])
            or any(PAIR.fullmatch(h) for h in rows[0])
        ):
            return {**report, "status": "no explicit header"}
        start = 1
        report["header_source"] = "body row"
    paired_headers = set()
    if start == 1:
        col = 0
        for cell in tables[0].findall(".//tr")[0]:
            width = int(cell.get("colspan", "1"))
            if width == 2 and clean(cell):
                paired_headers.add(col)
            col += width
    footnotes = {
        n.get("id"): clean(n) for n in wrap.findall("./table-wrap-foot//fn") if n.get("id")
    }
    heads = [header(rows[:start], i) for i in range(len(rows[0]))]
    caption = " ".join(clean(x) for x in wrap.findall("caption"))
    notes = " ".join(clean(x) for x in wrap.findall("table-wrap-foot"))
    previous = ""
    for r, row in enumerate(rows[start:], start):
        if (
            grouped
            and previous
            and re.fullmatch(r"\d+", row[0])
            and re.fullmatch(r"weeks?|days?|months?|hours?", heads[0], re.I)
        ):
            stub = f"{previous} / {heads[0]} {row[0]}"
        else:
            previous, stub = row_labels(row, previous, contextual=contextual)
        for c in range(len(row)):
            found = numbers(row, heads, c, paired_headers, stub)
            if not found:
                continue
            mean, spread, end = found
            head = heads[c]
            if end != c and heads[end] != head:
                head += " / " + heads[end]
            linked = refs[r][0].split() if c and re.search(r"\bpain\b", stub, re.I) else []
            definition = " ".join(footnotes.get(key, "") for key in linked)
            context = f"{stub} {head}".replace("_", " ")
            if not RATING.search(context) and RATING.search(definition):
                context += " " + definition
            if contextual and not RATING.search(context) and caption_rating(caption):
                context += " " + caption_rating(caption)
            if not RATING.search(context):
                continue
            reason = None
            if contextual and re.search(
                r"(?:\bF\s+or\b|χ[2²]|(?:^|\s)[tFpP]\s*(?:\(|value\b))", head
            ):
                reason = "test statistic"
            elif OTHER.search(context) or EXCLUDE.search(context):
                reason = "other outcome"
            elif contrast(context, caption, grouped):
                reason = "contrast or change"
            elif not grouped and any(
                re.search(r"(?:^| / )(?:total|overall|all patients)(?: \(| / |$)", axis, re.I)
                for axis in (stub, head)
            ):
                reason = "pooled group"
            if reason:
                report["excluded"].append([r + 1, c + 1, reason])
                continue
            proof = context if SD.search(context) else f"{context} {caption} {notes}"
            flags = []
            if not stub or not head:
                flags.append("incomplete axes")
            if UNSAFE.search(proof):
                flags.append("ambiguous dispersion")
            elif not SD.search(proof):
                flags.append("SD not explicit")
            if float(spread) < 0:
                flags.append("negative spread")
            if float(mean) < 0:
                flags.append("possible change")
            report["cells"].append(
                dict(
                    row=r + 1,
                    column=c + 1,
                    sd_column=end + 1,
                    stub=stub,
                    header=head,
                    footnotes=list(dict.fromkeys(linked + " ".join(refs[r][c : end + 1]).split())),
                    value=mean,
                    spread=spread,
                    status="held" if flags else "candidate",
                    flags=flags,
                    context_required=[
                        key
                        for key, pattern in (
                            ("visit", VISIT),
                            ("unit", SCALE_UNIT),
                            ("pain", re.compile(r"\bpain\b", re.I)),
                        )
                        if not pattern.search(context)
                    ]
                    + ["verify arm and interpretation"],
                )
            )
    return {**report, "status": "scanned"}


def scan(source: bytes, *, contextual: bool = False, grouped: bool = False) -> dict:
    root = ET.fromstring(source)
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    if root.tag != "article":
        raise ValueError("Expected JATS article")
    ids = {x.get("pub-id-type"): clean(x) for x in root.findall("./front/article-meta/article-id")}
    if not ids.get("pmcid"):
        raise ValueError("No PMCID")
    parents = {child: parent for parent in root.iter() for child in parent}
    for child in root.findall(".//sub-article") + root.findall(".//response"):
        parents[child].remove(child)
    wraps = root.findall("./body//table-wrap") + root.findall("./floats-group//table-wrap")
    counts = Counter(w.get("id") for w in wraps)
    tables = []
    for wrap in wraps:
        if not wrap.get("id") or counts[wrap.get("id")] != 1:
            tables.append(
                {"id": wrap.get("id"), "cells": [], "status": "missing or repeated identifier"}
            )
        else:
            tables.append(inspect(wrap, contextual=contextual, grouped=grouped))
    return {"sha256": hashlib.sha256(source).hexdigest(), "identifiers": ids, "tables": tables}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("articles", type=Path, nargs="+")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    reports = [scan(path.read_bytes()) for path in args.articles]
    if len({r["identifiers"]["pmcid"] for r in reports}) != len(reports):
        raise ValueError("Duplicate article")
    with args.out.open("x", encoding="utf-8", newline="\n") as out:
        json.dump(reports, out, indent=2)
        out.write("\n")


if __name__ == "__main__":
    main()
