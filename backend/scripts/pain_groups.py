"""Conservative group and visit hypotheses for offline JATS review only."""

import re

from scripts.read_pain_tables import VISIT

SIZE = re.compile(r"(?:,\s*|\s+)\(?\s*n\s*=\s*(\d+)\)?$", re.I)
COHORT = re.compile(
    r"^(?:total|overall|all(?: randomized| randomised| patients| participants)?|entire cohort)\b",
    re.I,
)
MARGINAL = re.compile(r"\b(?:main (?:treatment )?effects?|marginal (?:groups?|means?))\b", re.I)
POOL = re.compile(
    r"\b(?:pooled|combined groups?|both groups?|subtotal|subgroup|aggregated)\b", re.I
)
SUBSET = re.compile(
    r"\b(?:per[- ]protocol|completers?|as[- ]treated|responders?|safety population)\b", re.I
)
UNIT = re.compile(r"^(?:days?|weeks?|months?|hours?)$", re.I)


def split_header(header: str) -> tuple[str, int | None]:
    axis = header.split(" / ")[0]
    size = SIZE.search(axis)
    if size:
        return axis[: size.start()].strip(), int(size[1])
    return axis, None


def visit_label(cell: dict, caption: str) -> str | None:
    labels = set()
    for part in (cell["stub"] + " / " + cell["header"]).split(" / "):
        part = part.strip().lower()
        match = re.fullmatch(r"([a-z]+)\s*(\d+)|(\d+)\s*([a-z]+)", part)
        if match:
            unit = match[1] or match[4]
            number = int(match[2] or match[3])
            if UNIT.fullmatch(unit):
                labels.add(f"{unit.rstrip('s')} {number}" if number else "baseline")
        if part in {"before", "pre", "pre-treatment", "baseline"}:
            labels.add("baseline")
        if part in {"after", "post", "post-treatment"}:
            labels.add("after")
    if re.match(
        r"^baseline (?:characteristics|participants?|demographic|data|values)\b", caption, re.I
    ):
        labels.add("baseline")
    return next(iter(labels)) if len(labels) == 1 else None


def anchor_arms(table: dict, caption: str) -> dict[str, int]:
    """Accept an explicit randomized cohort only if its partition reconciles."""
    if (
        not re.search(r"\brandomi[sz]ed\b", caption, re.I)
        or re.search(r"\b(?:not|non|un)[- ]?randomi[sz]ed\b", caption, re.I)
        or SUBSET.search(caption)
        or MARGINAL.search(caption)
        or POOL.search(caption)
    ):
        return {}
    headers = {c["column"]: c["header"] for c in table["cells"]}
    arms = {}
    totals = []
    for header in headers.values():
        label, size = split_header(header)
        if not size or not label or label in arms or POOL.search(label) or SUBSET.search(label):
            return {}
        if COHORT.search(label):
            totals.append(size)
        else:
            arms[label] = size
    return arms if len(arms) >= 2 and totals == [sum(arms.values())] else {}


def classify(cell: dict, caption: str, arms: dict[str, int], peers: set[str]) -> dict:
    label, size = split_header(cell["header"])
    axis = cell["header"] + " / " + cell["stub"]
    kind = "unresolved"
    members = []
    if SUBSET.search(caption + " " + axis):
        kind = "subset"
    elif any(COHORT.search(part) for part in axis.split(" / ")):
        kind = "cohort"
        if arms and size == sum(arms.values()):
            members = sorted(arms)
    elif MARGINAL.search(caption + " " + axis):
        kind = "marginal"
        matching = [arm for arm in arms if label in re.split(r"\s+(?:plus|\+)\s+", arm, flags=re.I)]
        if 1 < len(matching) < len(arms) and sum(arms[a] for a in matching) == size:
            members = sorted(matching)
    elif POOL.search(caption + " " + axis):
        kind = "pooled"
    elif arms and label in arms and size == arms[label]:
        kind = "randomized_arm"
        members = [label]
    elif not arms and len(peers) >= 2 and label in peers:
        kind = "reported_group"
    return dict(kind=kind, label=label, n=size, members=members, visit=visit_label(cell, caption))


def annotate(report: dict, locations: dict[str, str]) -> None:
    anchors = {
        t["id"]: a
        for t in report["tables"]
        if t["cells"] and (a := anchor_arms(t, locations[t["id"] + ":caption"]))
    }
    arms = next(iter(anchors.values())) if len(anchors) == 1 else {}
    report["arm_partitions"] = anchors
    first = {}
    rejected_tables = {item["table"] for item in report["rejected"]}
    for table in report["tables"]:
        if not table["cells"]:
            continue
        caption = locations[table["id"] + ":caption"]
        table["caption"] = caption
        peers = set()
        for c in table["cells"]:
            label, n = split_header(c["header"])
            if (
                n
                and re.search(r"\b(?:arm|group)\b", label, re.I)
                and not VISIT.search(label)
                and not (COHORT.search(label) or POOL.search(label) or SUBSET.search(label))
            ):
                peers.add(label)
        for c in table["cells"]:
            g = classify(c, caption, arms, peers)
            c["analysis"] = g
            c["independent_count_allowed"] = False
            if table["id"] in rejected_tables:
                c["flags"].append("rejected evidence in this table")
            if (
                table["id"] in rejected_tables
                or g["kind"] not in {"randomized_arm", "reported_group"}
                or not g["visit"]
                or c["conflicts"]
            ):
                c["status"] = "held"
                c["flags"].append("verify population, visit or conflicts")
                if not c["conflicts"]:
                    c["disposition"] = "incomplete"
                continue
            key = (g["label"], g["n"], g["visit"], c["value"], c["spread"])
            if key in first:
                c["possible_repeat_of"] = first[key]
            else:
                first[key] = [table["id"], c["row"], c["column"]]
