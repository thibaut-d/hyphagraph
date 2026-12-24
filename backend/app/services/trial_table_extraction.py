"""Offline adapters for two published layouts. Never read the trial catalogue."""

import re
from hashlib import sha256
from io import BytesIO

from pypdf import PdfReader

from app.schemas.trial_evidence import Observation, TableCandidate, Visit


def _between(text: str, left: str, right: str) -> str:
    if text.count(left) != 1:
        raise ValueError(f"Missing or ambiguous marker: {left}")
    tail = text.split(left)[1]
    if tail.count(right) != 1:
        raise ValueError(f"Missing or ambiguous marker: {right}")
    return tail.split(right)[0].strip()


def _visit(months: int | None, observations: dict[str, Observation]) -> Visit:
    return Visit(
        anchor="baseline" if months is None else "treatment_end",
        months_after=months or 0,
        observations=observations,
    )


def _karatay(text: str) -> dict[str, Visit]:
    body = _between(text, "Table 1 ", " Number of tender points")
    if body.count(" VAS ") != 1:
        raise ValueError("Expected one VAS block")
    header, rows = body.split(" VAS ")
    header = re.sub(r"\s+", "", header).replace("¼", "=")
    if not header.endswith("AcG(N=24)ShG(N=25)SimG(N=23)PAcG-ShGPAcG-SimG"):
        raise ValueError("Unexpected Karatay groups")
    # In the Gazi copy pypdf reads the ± glyph as 6, attached to the SD.
    # Only accept that encoding between two one-digit, two-decimal scores.
    cell = r"([0-9]\.[0-9]{2})(?:\s*±\s*| 6\s?)([0-9]\.[0-9]{2})\*{0,5} "
    line = re.compile(cell * 3 + r"[<>]?0\.[0-9]+ [<>]?0\.[0-9]+")
    labels = [
        ("baseline", None, "Baseline"),
        ("end", 0, "After treatments"),
        ("month", 1, "1 mo after treatment"),
        ("late", 3, "3 mo after treatment"),
    ]
    visits = {}
    for key, months, label in labels:
        if not rows.startswith(label + " "):
            raise ValueError(f"Unexpected visit at {label}")
        match = line.match(rows, len(label) + 1)
        if not match:
            raise ValueError(f"Invalid VAS row at {label}")
        arms = ("acupuncture", "sham", "simulated")
        visits[key] = _visit(
            months,
            {
                arm: Observation(mean=float(match[2 * i + 1]), sd=float(match[2 * i + 2]))
                for i, arm in enumerate(arms)
            },
        )
        rows = rows[match.end() :].strip()
    if rows:
        raise ValueError("Unexpected VAS data")
    return visits


def _martin(text: str) -> dict[str, Visit]:
    block = _between(
        text, "TABLE 3. Results of the Fibromyalgia Impact Questionnaire (FIQ)", " MPI "
    )
    header = (
        "Baseline Immediately after treatment 1 mo after treatment 7 mo after treatment "
        + "Acu- P " * 4
        + "Symptoms "
        + "puncture Control value " * 4
        + "FIQ Total score "
    )
    if block.count(header) != 1 or "mean ± 1 SD" not in text:
        raise ValueError("Unexpected Martin layout or units")
    row = _between(block.split(header)[1], " Pain ", " Fatigue ")
    cell = r"([0-9]\.[0-9])\s*±\s*([0-9]\.[0-9]) "
    group = cell * 2 + r"[<>]?\.[0-9]+"
    if not re.fullmatch(" ".join([group] * 4), row):
        raise ValueError("Invalid FIQ pain row")
    visits = {}
    points = [("baseline", None), ("end", 0), ("month", 1), ("late", 7)]
    for (key, months), values in zip(points, re.findall(group, row), strict=True):
        a, b, c, d = map(float, values)
        visits[key] = _visit(
            months,
            {
                "electroacupuncture": Observation(mean=a, sd=b),
                "simulation": Observation(mean=c, sd=d),
            },
        )
    return visits


def extract_table(pmid: str, source: bytes, *, indexed_text: bool = False) -> TableCandidate:
    if pmid not in {"29220534", "16770975"}:
        raise ValueError("Unsupported article")
    karatay = pmid == "29220534"
    if indexed_text:
        if karatay:
            raise ValueError("Karatay requires the original PDF")
        text = source.decode("utf-8")
    else:
        pdf = PdfReader(BytesIO(source))
        if karatay and "10.1093/pm/pnx263" not in pdf.pages[0].extract_text():
            raise ValueError("Unexpected source DOI")
        text = pdf.pages[5 if karatay else 6].extract_text()
        if not karatay and "ACUPUNCTURE IMPROVES FIBROMYALGIA SYMPTOMS" not in " ".join(
            text.split()
        ):
            raise ValueError("Unexpected Martin article")
    text = " ".join(text.split())
    return TableCandidate(
        pmid=pmid,
        doi="10.1093/pm/pnx263" if karatay else "10.4065/81.6.749",
        parser="pain-tables-1",
        input_kind="indexed_text" if indexed_text else "pdf",
        input_sha256=sha256(source).hexdigest(),
        table=1 if karatay else 3,
        page=620 if karatay else 755,
        row="VAS" if karatay else "FIQ / Pain",
        instrument="vas" if karatay else "fiq_pain",
        outcome="pain",
        visits=_karatay(text) if karatay else _martin(text),
    )
