"""Produce layout proposals from masked packets without access to result values."""

import argparse
import json
import re
from pathlib import Path

from scripts import pain_statistics as stats
from scripts.map_pain_tables import NEGATIVE, SCALES, TEST, Block, Layout, competing
from scripts.read_pain_tables import CHANGE, RATING, SD


def definition(article: dict, table: dict, scale: str) -> tuple[str, str] | None:
    sources = {
        table["table"] + ":caption": table["caption"],
        table["table"] + ":table-wrap-foot": table["notes"],
        **article["passages"],
    }
    for key, text in sources.items():
        for clause in re.split(r"[;.!?]\s*", text):
            if (
                "…" in clause
                or NEGATIVE.search(clause)
                or competing(clause, scale)
                or not re.search(SCALES[scale], clause, re.I)
                or not re.search(r"\bpain\b", clause, re.I)
            ):
                continue
            if 5 <= len(clause.strip()) <= 180:
                return key, clause.strip()
    return None


def group_like(raw: str) -> bool:
    return bool(
        raw
        and re.search(r"[a-z]", raw, re.I)
        and not (
            RATING.search(raw)
            or SD.search(raw)
            or CHANGE.search(raw)
            or TEST.fullmatch(raw)
            or stats.visit(raw, "", raw)
            or re.fullmatch(r"variable|time|group|visit|week|outcome", raw, re.I)
        )
    )


def selectors(grid: list, start: int, r: int, c: int, first: int, caption: str):
    axes = [(f"column:{i + 1}", grid[i][c]) for i in reversed(range(start))]
    axes.extend((f"row:{i + 1}", grid[r][i]) for i in range(first))
    visit = next((k for k, v in axes if stats.visit(v, "", v)), None)
    if not visit and stats.visit(caption, caption, ""):
        visit = "caption"
    group = next((k for k, v in axes if k != visit and group_like(v)), None)
    return group, visit


def select(article: dict) -> Layout:
    blocks = []
    for table in article["tables"]:
        start = table.get("header_rows")
        if not start:
            continue
        grid = table["grid"]
        caption = table["caption"]
        definitions = {s: definition(article, table, s) for s in SCALES}
        section = None
        for r in range(start, len(grid)):
            row = grid[r]
            if len(set(row) - {""}) <= 1:
                section = r + 1 if row and RATING.search(row[0]) else None
                continue
            data = [i for i, v in enumerate(row) if i and "…" in v]
            for c in data:
                local = " ".join([*row[: data[0]], *(grid[i][c] for i in range(start))])
                if section:
                    local += " " + grid[section - 1][0]
                if CHANGE.search(local):
                    continue
                group, visit = selectors(grid, start, r, c, data[0], caption)
                if not group or not visit:
                    continue
                for scale, pattern in SCALES.items():
                    source = definitions[scale]
                    if not source or not (
                        re.search(pattern, local + " " + caption, re.I)
                        or stats.legend_matches(local, source[1], table["notes"])
                    ):
                        continue
                    blocks.append(
                        Block(
                            table=table["table"],
                            rows=[r + 1],
                            columns=[c + 1],
                            group=group,
                            visit=visit,
                            scale=scale,
                            location=source[0],
                            quote=source[1],
                            section=section,
                        )
                    )
                    break
    return Layout(pmcid=article["pmcid"], sha256=article["sha256"], blocks=blocks)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("packet", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    maps = [select(p).model_dump() for p in json.loads(args.packet.read_text(encoding="utf-8"))]
    with args.out.open("x", encoding="utf-8", newline="\n") as f:
        json.dump(maps, f, indent=2, ensure_ascii=False)
        f.write("\n")
