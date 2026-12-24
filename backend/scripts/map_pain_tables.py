"""ALG-13. Offline source-bound layout proposals. No graph writes."""

import argparse
import json
import re
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
from typing import Literal

from pydantic import Field

from scripts import pain_statistics as stats
from scripts.audit_pain_context import HEALTH, Strict, document
from scripts.benchmark_pain_tables import OTHER, PAIR, RATING, SD, UNSAFE, clean
from scripts.pain_groups import COHORT, MARGINAL, POOL, SUBSET, split_header, visit_label
from scripts.read_pain_tables import CHANGE, EXCLUDE, header, numbers, table_grid

PAIR_TEXT = re.compile(r"[+-]?\d+(?:\.\d+)?\s*(?:±|\()\s*[+-]?\d+(?:\.\d+)?\)?")
NEGATIVE = re.compile(
    r"\b(?:not|never|neither|unrelated|except|without|instead of|no measure)\b", re.I
)
TEST = re.compile(r"^(?:p[- ]?value|p|t|F|χ²|Z|statistic|time × group)$", re.I)
SCALES = {
    "VAS": r"\b(?:vas|visual analog(?:ue)? scale)\b",
    "NRS": r"\b(?:nprs|nrs|numeric(?:al)? (?:pain )?rating scale)\b",
}
COMPETING = re.compile(
    r"\b(?:itching|itch|appetite|soreness|well-being|distress|mood|quality of life)\b", re.I
)


class Block(Strict):
    """1-based grid selectors. A model never supplies values or clinical labels."""

    table: str = Field(min_length=1)
    rows: list[int] = Field(min_length=1, max_length=150)
    columns: list[int] = Field(min_length=1, max_length=150)
    group: str = Field(pattern=r"^(?:row|column):[1-9]\d*$")
    visit: str = Field(pattern=r"^(?:(?:row|column):[1-9]\d*|caption)$")
    scale: Literal["VAS", "NRS"]
    section: int | None = Field(default=None, ge=1)
    location: str = Field(min_length=1)
    quote: str = Field(min_length=5, max_length=180)


class Layout(Strict):
    pmcid: str = Field(pattern=r"^PMC\d+$")
    sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    blocks: list[Block]


def masked(text: str) -> str:
    return PAIR_TEXT.sub("…", text)


def packet(source: bytes) -> dict:
    report, locations, tables = document(source)
    result = dict(
        pmcid=report["identifiers"]["pmcid"],
        sha256=report["sha256"],
        tables=[],
        passages={
            k: masked(v) for k, v in locations.items() if k.startswith("p") and RATING.search(v)
        },
    )
    for key, table in tables.items():
        entry = dict(
            table=key,
            caption=masked(locations[key + ":caption"]),
            notes=masked(locations[key + ":table-wrap-foot"]),
        )
        result["tables"].append(entry)
        if len(table.findall(".//table")) != 1:
            entry["error"] = "no unique table"
            continue
        try:
            rows, start, _ = table_grid(table.find(".//table"))
        except ValueError as exc:
            entry["error"] = str(exc)
            continue
        entry["header_rows"] = start
        entry["grid"] = [
            [
                masked(v)
                if i < start
                else ("…" if re.match(r"^[<>±+-]?\d+(?:[.,]\d+)?$", v) else masked(v))
                for v in row
            ]
            for i, row in enumerate(rows)
        ]
    return result


def axis(selector: str, rows: list, start: int, r: int, c: int, caption: str) -> str:
    if selector == "caption":
        return caption
    direction, index = selector.split(":")
    i = int(index) - 1
    if direction == "column" and i < start:
        return rows[i][c]
    if direction == "row" and i < c and not PAIR.fullmatch(rows[r][i]):
        return rows[r][i]
    raise ValueError("Axis must point to a header tier or a preceding label")


def check_span(block: Block, locations: dict) -> None:
    passage = locations.get(block.location, "")
    if not (
        re.fullmatch(r"p\d+", block.location)
        or block.location in {block.table + ":caption", block.table + ":table-wrap-foot"}
    ):
        raise ValueError("Unrelated source location")
    if (
        block.quote not in passage
        or not re.search(SCALES[block.scale], block.quote, re.I)
        or not re.search(r"\bpain\b", block.quote, re.I)
    ):
        raise ValueError("Missing verbatim pain and scale definition")
    for m in re.finditer(re.escape(block.quote), passage):
        context = passage[max(0, m.start() - 40) : m.end() + 24]
        if NEGATIVE.search(context):
            raise ValueError("Check polarity")
    if competing(block.quote, block.scale):
        raise ValueError("Competing measures in definition")


def competing(text: str, scale: str) -> bool:
    return any(x.search(text) for x in (OTHER, HEALTH, EXCLUDE, COMPETING)) or any(
        re.search(v, text, re.I) for k, v in SCALES.items() if k != scale
    )


def time_label(raw: str, caption: str) -> str | None:
    if raw == caption:
        return visit_label(dict(header="", stub=""), caption)
    value = raw.strip().lower()
    if value == "screening":
        return value
    return visit_label(dict(header="", stub=value), "")


def mapped_cell(
    block: Block,
    rows: list,
    start: int,
    refs: list,
    heads: list,
    caption: str,
    notes: str,
    r: int,
    c: int,
    note_index: dict[str, str] | None = None,
) -> dict:
    if not start or not start <= r < len(rows) or not 0 < c < len(heads):
        raise ValueError("Missing headers or coordinates out of bounds")
    labels = list(
        dict.fromkeys(v for v in rows[r][: min(block.columns) - 1] if v and not PAIR.search(v))
    )
    stub = " / ".join(labels)
    scoped = note_index is not None
    ci = stats.interval(rows[r][c], heads[c]) if scoped else None
    found = (ci["mean"], ci["sd"], c) if ci else numbers(rows[r], heads, c, set(), stub)
    if not found:
        raise ValueError("No supported numeric pair")
    mean, sd, end = found
    group = axis(block.group, rows, start, r, c, caption)
    raw = axis(block.visit, rows, start, r, c, caption)
    name, n = stats.group_label(group) if scoped else split_header(group)
    local = stub + " / " + heads[c]
    flags = []
    if block.section is not None:
        s = block.section - 1
        if not start <= s < r or not re.search(SCALES[block.scale], rows[s][0], re.I):
            raise ValueError("Invalid scale section")
        if len(set(rows[s]) - {""}) != 1 or any(
            len(set(line) - {""}) <= 1 for line in rows[s + 1 : r]
        ):
            raise ValueError("Section boundary or data row")
        local = rows[s][0] + " / " + local
    if (
        not name
        or not re.search(r"[^\W\d_]", name)
        or TEST.fullmatch(name)
        or SD.search(name)
        or RATING.search(name)
        or time_label(name, "")
    ):
        flags.append("ambiguous group")
    visit = stats.visit(raw, caption, local) if scoped else time_label(raw, caption)
    if not visit or block.group == block.visit:
        flags.append("ambiguous visit")
    if any(TEST.fullmatch(p.strip()) for p in local.split(" / ")):
        flags.append("test statistic")
    if CHANGE.search(local) or re.search(
        r"\b(?:change|difference)s? (?:from|between)\b", caption, re.I
    ):
        flags.append("possible contrast")
    if any(COHORT.search(part) for part in local.split(" / ")) or any(
        token.search(local + " " + caption) for token in (POOL, MARGINAL, SUBSET)
    ):
        flags.append("possible aggregate or subset")
    legend = (
        scoped
        and block.location == block.table + ":table-wrap-foot"
        and stats.legend_matches(local, block.quote, notes)
    )
    if not legend and not re.search(SCALES[block.scale], local, re.I):
        if not re.search(SCALES[block.scale], caption, re.I) or competing(caption, block.scale):
            flags.append("scale not local")
    if competing(local, block.scale) or NEGATIVE.search(local):
        flags.append("competing outcome")
    proof = " ".join([local, caption, notes])
    extra = {}
    if note_index is not None:
        anchors = (
            refs[r][: min(block.columns) - 1]
            + refs[r][c : end + 1]
            + [refs[i][c] for i in range(start)]
        )
        if block.section:
            anchors.append(refs[block.section - 1][0])
        targets = list(dict.fromkeys(" ".join(anchors).split()))
        linked = " ".join(note_index[k] for k in targets if k in note_index)
        if any(key not in note_index for key in targets):
            flags.append("missing note")
        section = stats.section_summary(rows, start, r, c)
        proof_axis = local + " / " + section[1] if section else local
        evidence = stats.dispersion(proof_axis, caption, notes, linked, ci)
        if evidence not in {"local SD", "table SD"}:
            flags.append(evidence)
        if Decimal(sd) < 0 or Decimal(mean) < 0:
            flags.append("negative spread or possible change")
        measure = stats.units(local + " " + caption + " " + block.quote)
        if len(measure["units"]) > 1 or len(measure["ranges"]) > 1:
            flags.append("conflicting units or ranges")
        extra = dict(
            dispersion=evidence,
            summary_section=section,
            linked_notes=targets,
            raw_cell=rows[r][c],
            interval=ci,
            scale_legend=legend,
            **measure,
        )
    elif not SD.search(proof) or UNSAFE.search(proof) or Decimal(sd) < 0 or Decimal(mean) < 0:
        flags.append("uncertain summary")
    return dict(
        **extra,
        row=r + 1,
        column=c + 1,
        sd_column=end + 1,
        value=mean,
        spread=sd,
        stub=stub,
        header=heads[c],
        raw_group=group,
        raw_visit=raw,
        scale=block.scale,
        footnotes=list(dict.fromkeys(" ".join(refs[r][c : end + 1]).split())),
        analysis=dict(
            label=name, n=n, kind="reported_group" if not flags else "unresolved", visit=visit
        ),
        flags=flags,
        status="held" if flags else "candidate",
        comparison_allowed=False,
        independent_count_allowed=False,
    )


def apply_layout(source: bytes, layout: Layout, *, scoped: bool = False) -> dict:
    report, locations, tables = document(source)
    if (layout.sha256, layout.pmcid) != (report["sha256"], report["identifiers"]["pmcid"]):
        raise ValueError("Wrong document or revision")
    out = dict(sha256=layout.sha256, identifiers=report["identifiers"], tables=[], rejected=[])
    repeats = defaultdict(list)
    by_table = defaultdict(list)
    for block in layout.blocks:
        by_table[block.table].append(block)
    for key, blocks in by_table.items():
        if key not in tables or len(tables[key].findall(".//table")) != 1:
            raise ValueError("Missing or non-unique table")
        rows, start, refs = table_grid(tables[key].find(".//table"))
        heads = [header(rows[:start], i) for i in range(len(rows[0]))]
        if scoped:
            notes, note_index = stats.separate_notes(tables[key])
        else:
            notes = " ".join(clean(x) for x in tables[key].findall("table-wrap-foot"))
            note_index = None
        caption = locations[key + ":caption"]
        result = dict(
            id=key, caption=caption, notes=notes, cells=[], maps=[x.model_dump() for x in blocks]
        )
        out["tables"].append(result)
        seen = set()
        for i, block in enumerate(blocks):
            try:
                check_span(block, locations)
                if any(
                    s.startswith("row:") and int(s.split(":")[1]) >= min(block.columns)
                    for s in (block.group, block.visit)
                ):
                    raise ValueError("Axis overlaps data")
                if min(block.columns) < 2 or min(block.rows) <= start:
                    raise ValueError("Out of range")
            except ValueError as e:
                out["rejected"].append(dict(table=key, block=i, reason=str(e)))
                continue
            for row in block.rows:
                for column in block.columns:
                    if (row, column) in seen:
                        raise ValueError("Overlapping map")
                    seen.add((row, column))
                    try:
                        cell = mapped_cell(
                            block,
                            rows,
                            start,
                            refs,
                            heads,
                            caption,
                            notes,
                            row - 1,
                            column - 1,
                            note_index,
                        )
                    except ValueError as e:
                        out["rejected"].append(
                            dict(table=key, block=i, row=row, column=column, reason=str(e))
                        )
                        continue
                    cell["map"] = i
                    result["cells"].append(cell)
                    fingerprint = (block.scale, Decimal(cell["value"]), Decimal(cell["spread"]))
                    repeats[fingerprint].append((key, cell))
    for matches in repeats.values():
        for key, cell in matches:
            links = [
                [table, x["row"], x["column"]]
                for table, x in matches
                if x is not cell and x["analysis"]["visit"] != cell["analysis"]["visit"]
            ]
            if links:
                cell["possible_visit_conflict"] = links
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("articles", type=Path, nargs="+")
    parser.add_argument("--out", type=Path, required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--packet", action="store_true")
    mode.add_argument("--maps", type=Path)
    parser.add_argument("--scoped", action="store_true", help="ALG-14 local statistical checks")
    args = parser.parse_args()
    sources = [p.read_bytes() for p in args.articles]
    if args.packet:
        reports = [packet(x) for x in sources]
    else:
        layouts = [
            Layout.model_validate(x) for x in json.loads(args.maps.read_text(encoding="utf-8"))
        ]
        reports = [
            apply_layout(s, m, scoped=args.scoped) for s, m in zip(sources, layouts, strict=True)
        ]
    ids = [r["pmcid"] if args.packet else r["identifiers"]["pmcid"] for r in reports]
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate publication")
    with args.out.open("x", encoding="utf-8", newline="\n") as f:
        json.dump(reports, f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    main()
