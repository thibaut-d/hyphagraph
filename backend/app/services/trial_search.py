"""Search recorded outcomes through the roles of two current research findings."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, TypeAdapter

from app.schemas.relation import RelationRead
from app.schemas.trial_evidence import PMID, Key, Label, Measure, Record
from app.services.trial_evidence import trial_record


class Report(Record):
    pmid: PMID
    doi: str = Field(pattern=r"^10\.\d{4,9}/\S+$")
    kind: Literal["table", "abstract", "related"]
    method: Label
    arm: Key | None = None
    measures: list[Key] | None = Field(default=None, min_length=2, max_length=2)


class Scope(Record):
    agent: Key
    condition: Key
    targets: list[Key] = Field(min_length=2, max_length=2)
    label: Label
    outcomes: list[Label] = Field(min_length=2, max_length=2)
    reports: list[Report]


class JointVisit(Record):
    months_after: int | None
    means: list[float]


class LocatedReport(Report):
    rows: list[str]
    page: int | None = None
    table: int | None = None
    group: Label | None = None
    visits: list[JointVisit]


class TrialSearch(Record):
    label: Label
    outcomes: list[Label]
    reports: list[LocatedReport]


def joint_visits(first: Measure, second: Measure, arm: str) -> list[JointVisit]:
    # Visit keys are local to a measure. Align by anchor and offset, never by position.
    def values(measure: Measure):
        return {
            (v.anchor, v.months_after): v.observations[arm].mean
            for v in measure.visits.values()
            if arm in v.observations and v.observations[arm].mean is not None
        }

    a, b = values(first), values(second)
    return [
        JointVisit(months_after=None if k[0] == "baseline" else k[1], means=[a[k], b[k]])
        for k in sorted(a.keys() & b.keys())
    ]


def locate(report: Report, targets: list[str]) -> LocatedReport:
    if report.kind == "abstract":
        if report.arm or report.measures:
            raise ValueError("An abstract cannot supply table observations")
        return LocatedReport(**report.model_dump(), rows=[], visits=[])
    trial = trial_record(report.pmid)
    if not trial or trial.doi != report.doi or not report.measures or report.arm not in trial.arms:
        raise ValueError("Unbound primary report")
    a, b = [trial.measures[key] for key in report.measures]
    if (a.table, a.page) != (b.table, b.page) or a.outcome == b.outcome:
        raise ValueError("Expected distinct measures in a single table")
    if a.outcome != targets[0] or (b.outcome == targets[1]) != (report.kind == "table"):
        raise ValueError("Outcome mismatch")
    return LocatedReport(
        **report.model_dump(),
        rows=[a.row, b.row],
        page=a.page,
        table=a.table,
        group=trial.arms[report.arm].label,
        visits=joint_visits(a, b, report.arm),
    )


@lru_cache(maxsize=1)
def _index() -> dict[tuple[str, str, frozenset[str]], TrialSearch]:
    path = Path(__file__).resolve().parents[2] / "data" / "trial_search.json"
    scopes = TypeAdapter(list[Scope]).validate_json(path.read_bytes())
    index = {}
    for scope in scopes:
        key = (scope.agent, scope.condition, frozenset(scope.targets))
        if key in index or len(key[2]) != 2:
            raise ValueError("Ambiguous trial search scope")
        for field in ("pmid", "doi"):
            if len({getattr(r, field).lower() for r in scope.reports}) != len(scope.reports):
                raise ValueError("Ambiguous primary publication")
        index[key] = TrialSearch(
            label=scope.label,
            outcomes=scope.outcomes,
            reports=[locate(report, scope.targets) for report in scope.reports],
        )
    return index


def search_reports(a: RelationRead, b: RelationRead) -> TrialSearch | None:
    # Each role must be unambiguous. Free text and display labels cannot supply edges.
    def role(row, kind):
        roles = [r for r in row.roles if r.role_type == kind]
        if len(roles) == 1 and roles[0].entity_slug:
            return roles[0].entity_id, roles[0].entity_slug

    agent, condition = role(a, "agent"), role(a, "condition")
    x, y = role(a, "target"), role(b, "target")
    if not agent or agent != role(b, "agent") or not condition or condition != role(b, "condition"):
        return None
    if not x or not y or x[0] == y[0]:
        return None
    return _index().get((agent[1], condition[1], frozenset((x[1], y[1]))))
