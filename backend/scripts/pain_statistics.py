"""ALG-14. Local statistical definitions for offline table review."""

import re
from decimal import Decimal
from xml.etree import ElementTree as ET

from scripts.benchmark_pain_tables import NUM, RATING, SD, UNSAFE, clean
from scripts.pain_groups import split_header, visit_label

INTERVAL = re.compile(rf"({NUM})\s*±\s*({NUM})\s*\(\s*({NUM})\s*(?:,|to)\s*({NUM})\s*\)", re.I)
KEY = re.compile(
    r"\bmean\s*±\s*SD\s*\(\s*(\d{1,2}(?:\.\d+)?)\s*%\s*(?:CI|confidence interval)\s*\)", re.I
)
ERROR = re.compile(r"\b(?:SE|SEM|standard errors?)\b", re.I)
RANGE = re.compile(r"(?<![\d.])0\s*(?:[–-]|to)\s*(10|100)\b", re.I)
MEAN_SD = re.compile(r"\bmeans?\s*(?:±|\(|with|and|,)\s*(?:standard deviations?|SD)\b", re.I)
TIME = re.compile(
    r"\b(?:(minutes?|min|hours?|days?|weeks?|months?|visits?)\s*(\d+)|(\d+)\s*(minutes?|min|hours?|days?|weeks?|months?))\b",
    re.I,
)


def separate_notes(wrap: ET.Element) -> tuple[str, dict[str, str]]:
    parts = []
    linked = {}
    for foot in wrap.findall("table-wrap-foot"):
        if (foot.text or "").strip():
            parts.append(foot.text.strip())
        for ch in foot:
            text = clean(ch)
            if ch.tag == "fn" and ch.get("id"):
                if ch.get("id") in linked:
                    raise ValueError("Duplicate note identifier")
                linked[ch.get("id")] = text
            parts.append(text)
            if (ch.tail or "").strip():
                parts.append(ch.tail.strip())
    return " ".join(parts), linked


def interval(raw: str, heading: str) -> dict | None:
    hit = INTERVAL.fullmatch(raw)
    if not hit:
        return None
    keys = KEY.findall(heading)
    if len(keys) != 1 or UNSAFE.search(KEY.sub("", heading)):
        raise ValueError("No unique mean SD and interval heading")
    level = keys[0]
    mean, sd, low, high = hit.groups()
    if not (
        0 < Decimal(level) < 100
        and Decimal(sd) >= 0
        and Decimal(low) <= Decimal(mean) <= Decimal(high)
    ):
        raise ValueError("Inconsistent interval or spread")
    return dict(mean=mean, sd=sd, level=level, lower=low, upper=high)


def dispersion(local: str, caption: str, notes: str, linked: str, ci: dict | None) -> str:
    """A local SD definition outweighs unrelated comparison notes, never conflicting SE."""
    direct = " ".join([local, linked])
    # Negative or conflicting source evidence is always retained.
    if ERROR.search(direct + " " + caption + " " + notes):
        return (
            "conflicting SE and SD"
            if SD.search(direct + " " + caption + " " + notes)
            else "standard error"
        )
    if ci:
        direct = KEY.sub("mean SD", direct)
    if UNSAFE.search(direct):
        return "ambiguous local summary"
    if SD.search(direct):
        return "local SD"
    scope = caption + " " + notes
    if MEAN_SD.search(scope) and not UNSAFE.search(scope):
        return "table SD"
    return "ambiguous table summary" if UNSAFE.search(scope) else "missing SD definition"


def section_summary(rows: list, start: int, r: int, c: int) -> tuple[int, str] | None:
    """A repeated column key ends at a blank, text or different key in this column."""
    for i in range(r - 1, start - 1, -1):
        field = rows[i][c]
        if re.match(r"^[<>+-]?\d", field):
            continue
        if not rows[i][0] and (MEAN_SD.fullmatch(field) or UNSAFE.search(field)):
            return i + 1, field
        return None
    return None


def group_label(raw: str) -> tuple[str, int | None]:
    return split_header(re.sub(r"(?<=\S)\((?=[nN]\s*=)", " (", raw))


def visit(raw: str, caption: str, local: str) -> str | None:
    """Only use a baseline caption when it does not conflict with a visit axis."""
    baseline = bool(re.search(r"\bbaseline\b", caption, re.I))
    if raw == caption:
        if (
            not baseline
            or TIME.search(caption)
            or re.search(
                r"\b(?:after|post|follow.up|change|difference|from|versus|vs)\b", caption, re.I
            )
        ):
            return None
        name = "baseline"
    else:
        text = raw.strip().lower()
        name = visit_label(dict(stub=text, header=""), "")
        if text == "screening":
            name = text
        elif m := TIME.fullmatch(text):
            unit = (m[1] or m[4]).rstrip("s")
            unit = "minute" if unit == "min" else unit
            name = name or f"{unit} {int(m[2] or m[3])}"
    if not name:
        return None
    if baseline and name != "baseline" and not TIME.search(caption):
        return None
    for part in local.split(" / "):
        axis = visit_label(dict(stub=part, header=""), "")
        if axis and axis != name:
            return None
    return name


def legend_matches(local: str, quote: str, notes: str) -> bool:
    ranges = RANGE.findall(local)
    if (
        len(ranges) != 1
        or RANGE.findall(quote) != ranges
        or not re.search(r"\bpain\b", local, re.I)
    ):
        return False
    scales = {
        "NRS" if "rat" in s.lower() or "nr" in s.lower() else "VAS" for s in RATING.findall(notes)
    }
    return quote in notes and len(scales) == 1 and RANGE.findall(notes) == ranges


def units(text: str) -> dict:
    return {
        "units": sorted(set(re.findall(r"\b(?:mm|cm)\b", text.lower()))),
        "ranges": sorted(set("0-" + v for v in RANGE.findall(text))),
    }
