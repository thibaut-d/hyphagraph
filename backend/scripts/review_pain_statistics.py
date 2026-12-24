"""Read-only ALG-14 diagnostics. Never change the frozen reader or its scores."""

import argparse
import csv
import json
import re
from collections import Counter
from decimal import Decimal
from pathlib import Path

from scripts.audit_pain_context import document
from scripts.map_pain_tables import SCALES
from scripts.score_pain_groups import dimensions

LIMITS = re.compile(
    r"\brange(?:,| from)?\s+(\d+)\s*(?:to|[-–])\s*(\d+)\b|\bscale of (\d+) to (\d+)\b", re.I
)


def review_ranges(report: dict, source: bytes) -> list[dict]:
    """Post hoc warning only. A shared acronym does not establish a shared instrument."""
    original, locations, _ = document(source)
    if original["sha256"] != report["sha256"] or original["identifiers"] != report["identifiers"]:
        raise ValueError("Source revision mismatch")
    findings = []
    for scale in sorted({c["scale"] for t in report["tables"] for c in t["cells"]}):
        definitions = []
        notes = [v for k, v in locations.items() if k.endswith(":table-wrap-foot")]
        for location, passage in locations.items():
            # A table paragraph can be enumerated twice. Prefer the table locator.
            if location.startswith("p") and any(passage in note for note in notes):
                continue
            for match in LIMITS.finditer(passage):
                excerpt = passage[max(0, match.start() - 92) : match.end() + 60]
                if not re.search(SCALES[scale], excerpt, re.I) or not re.search(
                    r"\bpain\b", excerpt, re.I
                ):
                    continue
                low, high = map(int, (match[1], match[2]) if match[1] else (match[3], match[4]))
                if low >= high:
                    raise ValueError("Invalid scale range")
                definitions.append(
                    dict(
                        location=location, offset=match.start(), quote=match[0], low=low, high=high
                    )
                )
        limits = sorted({(s["low"], s["high"]) for s in definitions})
        if len(limits) < 2:
            continue
        affected = []
        for table in report["tables"]:
            for c in table["cells"]:
                if c["scale"] == scale and c["status"] == "candidate":
                    affected.append(
                        dict(
                            table=table["id"],
                            row=c["row"],
                            column=c["column"],
                            outside=[
                                [a, b] for a, b in limits if not a <= Decimal(c["value"]) <= b
                            ],
                        )
                    )
        findings.append(
            dict(
                pmcid=report["identifiers"]["pmcid"],
                sha256=report["sha256"],
                scale=scale,
                definitions=definitions,
                review_required=affected,
            )
        )
    return findings


def diagnostic(directory: Path, reports: list[dict]) -> dict:
    scores = dimensions(directory, reports)
    with (directory / "reference.csv").open(encoding="utf-8", newline="") as stream:
        ref = {
            (x["pmcid"], x["table"], int(x["row"]), int(x["column"])): x
            for x in csv.DictReader(stream)
            if x["qualification"] == "table"
        }
    counts = Counter()
    for r in reports:
        for t in r["tables"]:
            for c in t["cells"]:
                a = ref.get((r["identifiers"]["pmcid"], t["id"], c["row"], c["column"]))
                if a is None:
                    counts["outside"] += 1
                    continue
                same = (
                    Decimal(a["mean"]) == Decimal(c["value"])
                    and Decimal(a["sd"]) == Decimal(c["spread"])
                    and int(a["sd_column"]) == c["sd_column"]
                )
                counts["pair"] += same
                counts["group_label"] += c["analysis"]["label"] == a["arm"]
                counts["visit"] += c["analysis"]["visit"] == a["visit"]
                counts["eligible_held"] += c["status"] == "held"
                counts["intervals"] += c["interval"] is not None
    return dict(
        diagnostic=dict(counts),
        strict=scores["dimensions"],
        totals=scores["total"],
        post_baseline=scores["post_baseline"],
        by_article=scores["by_article"],
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("report", type=Path)
    parser.add_argument("--source-dir", type=Path)
    args = parser.parse_args()
    reports = json.loads(args.report.read_text(encoding="utf-8"))
    results = diagnostic(args.directory, reports)
    if args.source_dir:
        results["post_hoc_range_flags"] = [
            finding
            for r in reports
            for finding in review_ranges(
                r, (args.source_dir / (r["identifiers"]["pmcid"] + ".xml")).read_bytes()
            )
        ]
    print(json.dumps(results, indent=2))
