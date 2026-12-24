"""Offline benchmark. Locate pain scores in JATS tables, never update the catalogue."""

import argparse
import hashlib
import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET

# Restrict the target to named unidimensional pain ratings, not total scores.
RATING = re.compile(
    r"\b(?:vas|nrs|nprs|v[ .]a[ .]s|visual analog(?:ue)? scale|"
    r"numeric(?:al)? (?:pain )?rating scale)\b",
    re.I,
)
OTHER = re.compile(
    r"\b(?:fatigue|sleep|stiffness|depression|anxiety|satisfaction|mobility)\b", re.I
)
SD = re.compile(r"\b(?:s\.?d\.?|standard deviations?)\b", re.I)
UNSAFE = re.compile(
    r"\b(?:sem|se|standard errors?|medians?|iqr|interquartile|quartiles?|"
    r"confidence intervals?|ci|ranges?)\b",
    re.I,
)
NUM = r"[+-]?(?:\d+(?:\.\d+)?|\.\d+)"
PAIR = re.compile(rf"({NUM})\s*(?:±\s*({NUM})|\(\s*({NUM})\s*\))")


def clean(element: ET.Element) -> str:
    return " ".join("".join(element.itertext()).replace("−", "-").split())


def grid(table: ET.Element) -> tuple[list[list[str]], int]:
    """Expand merged headers. Reject overlapping and ragged cells instead of shifting."""
    cells = {}
    rows = table.findall("./thead/tr") + table.findall("./tbody/tr") + table.findall("./tr")
    if len(table.findall(".//tr")) != len(rows) or not rows:
        raise ValueError("unsupported rows")
    for r, row in enumerate(rows):
        col = 0
        for cell in row:
            if cell.tag not in ("th", "td"):
                raise ValueError("unsupported cell")
            while (r, col) in cells:
                col += 1
            width, height = (int(cell.get(key, "1")) for key in ("colspan", "rowspan"))
            if not (1 <= width <= 128 and 1 <= height <= len(rows) - r and col + width <= 128):
                raise ValueError("invalid span")
            value = clean(cell)
            if (width > 1 or height > 1) and PAIR.fullmatch(value):
                raise ValueError("merged statistic")
            for y in range(r, r + height):
                for x in range(col, col + width):
                    if (y, x) in cells:
                        raise ValueError("overlapping cells")
                    cells[y, x] = value
            col += width
    if not cells:
        raise ValueError("empty table")
    width = max(x for _, x in cells) + 1
    if len(cells) != len(rows) * width:
        raise ValueError("ragged table")
    return [[cells[r, c] for c in range(width)] for r in range(len(rows))], len(
        table.findall("./thead/tr")
    )


def inspect_table(wrap: ET.Element) -> dict:
    tables = wrap.findall(".//table")
    report = {"label": wrap.findtext("label"), "id": wrap.get("id"), "cells": []}
    if len(tables) != 1:
        return {**report, "status": "no unique text table"}
    try:
        rows, first = grid(tables[0])
    except ValueError as exc:
        return {**report, "status": str(exc)}
    if not first:
        return {**report, "status": "no explicit header"}
    notes = " ".join(clean(x) for x in wrap if x.tag in ("caption", "table-wrap-foot"))
    group = ""
    for r, row in enumerate(rows[first:], first):
        distinct = list(dict.fromkeys(filter(None, row)))
        if len(distinct) == 1 and not re.search(r"^\d", distinct[0]):
            group = distinct[0]
            continue
        labels = []
        for value in row:
            if re.search(r"^[<>≤≥±+-]?\s*[\d.]", value) and not re.match(
                r"^\d+\s*(?:weeks?|months?|days?|hours?|wk|mo)\b", value, re.I
            ):
                break
            if value:
                labels.append(value)
        stub = " / ".join(filter(None, [group, *labels]))
        for c, value in enumerate(row):
            pair = PAIR.fullmatch(value)
            if not pair:
                continue
            head = " / ".join(dict.fromkeys(h[c] for h in rows[:first] if h[c]))
            context = f"{stub} {head}"
            if not RATING.search(context) or OTHER.search(context):
                continue
            qualifier = context if SD.search(context) else context + " " + notes
            if not stub or not head:
                status = "incomplete axes"
            elif UNSAFE.search(qualifier):
                status = "ambiguous dispersion"
            elif not SD.search(qualifier):
                status = "SD not explicit"
            elif float(pair[2] or pair[3]) < 0:
                status = "negative spread"
            else:
                status = "candidate"
            report["cells"].append(
                dict(
                    row=r + 1,
                    column=c + 1,
                    stub=stub,
                    header=head,
                    value=pair[1],
                    spread=pair[2] or pair[3],
                    status=status,
                )
            )
    report["status"] = "scanned"
    return report


def scan(source: bytes) -> dict:
    root = ET.fromstring(source)
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    if root.tag != "article":
        raise ValueError("Expected JATS article")
    identifiers = {
        x.get("pub-id-type"): clean(x) for x in root.findall("./front/article-meta/article-id")
    }
    return {
        "sha256": hashlib.sha256(source).hexdigest(),
        "identifiers": identifiers,
        "tables": [inspect_table(w) for w in root.findall("./body//table-wrap")],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("articles", type=Path, nargs="+")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    reports = [scan(path.read_bytes()) for path in args.articles]
    with args.out.open("x", encoding="utf-8", newline="\n") as out:
        json.dump(reports, out, indent=2)
        out.write("\n")


if __name__ == "__main__":
    main()
