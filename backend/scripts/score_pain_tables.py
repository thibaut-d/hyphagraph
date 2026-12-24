"""Evaluate the frozen offline reader. Never pass a reference to the extractor."""

import csv
import json
from argparse import ArgumentParser
from decimal import Decimal
from pathlib import Path


def index(records):
    indexed = {}
    for key, record in records:
        if key in indexed:
            raise ValueError(f"Duplicate key {key}")
        indexed[key] = record
    return indexed


def score(reports: list[dict], reference: list[dict]) -> dict:
    by_article = index((r["identifiers"]["pmcid"], r) for r in reports)
    if {r["pmcid"] for r in reference} - by_article.keys():
        raise ValueError("Reference article missing from run")
    expected = index(
        ((r["pmcid"], r["table"], int(r["row"]), int(r["column"])), r) for r in reference
    )
    found = index(
        ((pmcid, t["id"], c["row"], c["column"]), c)
        for pmcid, r in by_article.items()
        for t in r["tables"]
        for c in t["cells"]
    )
    rows = []
    for key in sorted(expected.keys() | found.keys()):
        pmcid, table, row, column = key
        source = expected.get(key)
        cell = found.get(key)
        eligible = source is not None and source["qualification"] == "table"
        if cell is None:
            result = "missed" if eligible else "outside"
        elif cell["status"] != "candidate":
            result = "held"
        elif not eligible:
            result = "unsupported"
        elif (
            int(source["sd_column"]) != cell.get("sd_column", column)
            or Decimal(source["mean"]) != Decimal(cell["value"])
            or Decimal(source["sd"]) != Decimal(cell["spread"])
        ):
            result = "wrong"
        else:
            result = "exact"
        rows.append(
            dict(
                pmcid=pmcid,
                table=table,
                row=row,
                column=column,
                eligible=eligible,
                visit=source["visit"] if source else None,
                result=result,
            )
        )

    def counts(group):
        return {
            "eligible": sum(r["eligible"] for r in group),
            **{
                s: sum(r["result"] == s for r in group)
                for s in ("exact", "wrong", "unsupported", "missed", "held", "outside")
            },
        }

    return {
        "total": counts(rows),
        "by_article": {p: counts([r for r in rows if r["pmcid"] == p]) for p in by_article},
        "baseline": counts([r for r in rows if r["visit"] == "baseline"]),
        "post_baseline": counts([r for r in rows if r["visit"] and r["visit"] != "baseline"]),
        "rows": rows,
    }


def evaluate(directory: Path, reports: list[dict]) -> dict:
    frozen = json.loads((directory / "observed.json").read_text(encoding="utf-8"))
    fingerprints = {r["identifiers"]["pmcid"]: r["sha256"] for r in frozen}
    if fingerprints != {r["identifiers"]["pmcid"]: r["sha256"] for r in reports}:
        raise ValueError("Corpus or input digest changed. Score separately as a new run.")
    with (directory / "reference.csv").open(encoding="utf-8", newline="") as stream:
        return score(reports, list(csv.DictReader(stream)))


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    result = evaluate(args.directory, json.loads(args.report.read_text(encoding="utf-8")))
    print(json.dumps(result, indent=2))
