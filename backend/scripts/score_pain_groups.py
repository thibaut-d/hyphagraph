"""Score group identity and visit independently of numeric candidate status."""

import csv
import json
from argparse import ArgumentParser
from pathlib import Path

from scripts.score_pain_tables import evaluate, index


def dimensions(directory: Path, reports: list[dict]) -> dict:
    scores = evaluate(directory, reports)
    cells = index(
        ((r["identifiers"]["pmcid"], t["id"], c["row"], c["column"]), c)
        for r in reports
        for t in r["tables"]
        for c in t["cells"]
    )
    with (directory / "reference.csv").open(encoding="utf-8", newline="") as stream:
        reference = index(
            ((r["pmcid"], r["table"], int(r["row"]), int(r["column"])), r)
            for r in csv.DictReader(stream)
        )
    counts = dict(eligible=0, group=0, visit=0, both=0, exact_with_both=0)
    for row in scores["rows"]:
        if not row["eligible"]:
            continue
        key = (row["pmcid"], row["table"], row["row"], row["column"])
        expected = reference[key]
        g = cells.get(key, {}).get("analysis", {})
        group = (
            g.get("kind") in {"randomized_arm", "reported_group"} and g["label"] == expected["arm"]
        )
        visit = bool(expected["visit"]) and g.get("visit") == expected["visit"]
        counts["eligible"] += 1
        counts["group"] += group
        counts["visit"] += visit
        counts["both"] += group and visit
        counts["exact_with_both"] += group and visit and row["result"] == "exact"
        row.update(group_match=group, visit_match=visit)
    return {**scores, "dimensions": counts}


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    print(
        json.dumps(
            dimensions(args.directory, json.loads(args.report.read_text(encoding="utf-8"))),
            indent=2,
        )
    )
