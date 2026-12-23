"""Offline second-domain adapter rehearsal. Read only the two pinned registry files."""

import csv
import io
import json
from hashlib import sha256
from pathlib import Path
from statistics import median
from time import perf_counter_ns

from app.schemas.workbench import Digest, TableCell
from app.schemas.workbench_domain import Contract, Identifier, Text

ROOT = Path(__file__).resolve().parents[2] / ".temp" / "workbench"
MODELS = ("tf_efficientnet_b0.in1k", "resnet50.tv_in1k")
BASE = (
    "model",
    "img_size",
    "top1",
    "top1_err",
    "top5",
    "top5_err",
    "param_count",
    "crop_pct",
    "interpolation",
)
DIFF = ("top1_diff", "top5_diff", "rank_diff")
FILES = {
    "B6": (
        "results-imagenet.csv",
        "timm:imagenet.validation",
        "30972bf7c7ab451bbd4480ec6116b13d0a84441c57bbc946896fd312264acfcd",
        BASE,
    ),
    "B7": (
        "results-imagenetv2-matched-frequency.csv",
        "timm:imagenet-v2.matched",
        "1d066d8897c40224b14f3cf1d02029c49ebdc56b761ba9a3841bd3bdd3bd0a8e",
        BASE + DIFF,
    ),
}


class Observation(Contract):
    protocol: Identifier
    checkpoint: Text
    source: Text
    digest: Digest
    size: int
    crop: Text
    interpolation: Text
    top1: TableCell


def parse(case: str, raw: bytes) -> tuple[Observation, ...]:
    filename, protocol, digest, fields = FILES[case]
    if sha256(raw).hexdigest() != digest:
        raise ValueError("unapproved source revision")
    rows = csv.reader(io.StringIO(raw.decode("utf-8"), newline=""), strict=True)
    if tuple(next(rows)) != fields:
        raise ValueError("unexpected registry schema")
    observations = {}
    for row in rows:
        if len(row) != len(fields):
            raise ValueError(f"line {rows.line_num}: incomplete registry row")
        model = row[0]
        if model not in MODELS:
            continue
        if model in observations or not 0 <= float(row[2]) <= 100:
            raise ValueError(f"line {rows.line_num}: duplicate or invalid checkpoint")
        observations[model] = Observation(
            protocol=protocol,
            checkpoint=model,
            digest=digest,
            source=f"https://github.com/huggingface/pytorch-image-models/blob/v1.0.22/results/{filename}?plain=1#L{rows.line_num}",
            size=int(row[1]),
            crop=row[7],
            interpolation=row[8],
            top1=TableCell(
                kind="table",
                row=rows.line_num,
                column=3,
                headers=(model, "top1"),
                unit="unit:percent",
                value=row[2],
            ),
        )
    if set(observations) != set(MODELS):
        raise ValueError("missing checkpoint")
    return tuple(observations[k] for k in MODELS)


def verify(directory: Path) -> dict[str, tuple[Observation, ...]]:
    results = {k: parse(k, (directory / ("kw16-" + v[0])).read_bytes()) for k, v in FILES.items()}
    for left, right in zip(results["B6"], results["B7"], strict=True):
        if left.protocol == right.protocol or (
            left.checkpoint,
            left.size,
            left.crop,
            left.interpolation,
        ) != (right.checkpoint, right.size, right.crop, right.interpolation):
            raise ValueError("incompatible pair or missing protocol contrast")
    return results


def main() -> None:
    expected = verify(ROOT)
    timings = []
    for _ in range(31):
        start = perf_counter_ns()
        measured = verify(ROOT)
        timings.append((perf_counter_ns() - start) / 1_000_000)
        if measured != expected:
            raise ValueError("non-reproducible registry reading")
    print(
        json.dumps(
            {k: [o.model_dump(mode="json") for o in rows] for k, rows in expected.items()}, indent=2
        )
    )
    print(
        "Paired file validation and selection (ms)",
        {"runs": len(timings), "median": median(timings), "p95": sorted(timings)[29]},
    )


if __name__ == "__main__":
    main()
