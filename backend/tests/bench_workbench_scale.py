"""Measure synthetic in-memory selection separately from bounded rendering. No provider or DB."""

from datetime import UTC, datetime
from inspect import unwrap
from statistics import median
from time import perf_counter_ns
from uuid import uuid4

from app.schemas.workbench import Draft
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_policy import Projection, Reading
from app.schemas.workbench_question import Selection, WindowRequest
from app.services.workbench_policy import select_members
from app.services.workbench_question import page_answer, resolve_choice
from tests.test_workbench_contracts import health_domain, referral_draft
from tests.test_workbench_policy import BROAD, ROOT, policy


def main() -> None:
    # Use the same developer-only fixture as the KW-13 integration test.
    domain: Domain = unwrap(health_domain)()
    sample: Draft = unwrap(referral_draft)(domain)
    snapshot = uuid4()
    selection = Selection(
        snapshot_id=snapshot,
        arm="A0",
        evidence_scope=BROAD,
        root=ROOT,
        locale="fr",
        expanded=("sim:R18-1", "sim:R19-1"),
    )
    for count in (3, 30, 300, 3000):
        extras = tuple(
            sample.assertions[1].model_copy(
                update={"revision_id": f"sim:step-{i}", "assertion_id": f"sim:item-{i}"}
            )
            for i in range(count - 3)
        )
        draft = sample.model_copy(update={"assertions": (*sample.assertions, *extras)})
        inputs = policy(snapshot, domain, draft)
        checks = []
        resolve = []
        expected = None
        for _ in range(12):
            begin = perf_counter_ns()
            decisions, members, _ = select_members(draft, domain, inputs, BROAD)
            checks.append((perf_counter_ns() - begin) / 1e6)
            reading = Reading(
                projection=Projection(
                    key="0" * 64,
                    snapshot_id=snapshot,
                    number=1,
                    policy_version=inputs.rules.version,
                    calculation_version="sim",
                    evidence_scope=BROAD,
                    members=members,
                    estimates=(),
                ),
                decisions=decisions,
                inputs=inputs,
                reviewer_id=None,
                recorded_at=datetime.now(UTC),
            )
            start = perf_counter_ns()
            answer = resolve_choice(selection, reading, "Synthetic referral")
            resolve.append((perf_counter_ns() - start) / 1e6)
            if not answer.graph or len(answer.graph.nodes) != 7 or len(answer.omitted) != count - 3:
                raise RuntimeError("incorrect projection")
            if expected and answer != expected:
                raise RuntimeError("changed projection")
            expected = answer
        print(
            count,
            round(median(checks[1:]), 3),
            round(median(resolve[1:]), 3),
            len(answer.model_dump_json().encode()),
            len(page_answer(answer, WindowRequest(selection=selection)).model_dump_json().encode()),
            flush=True,
        )


if __name__ == "__main__":
    main()
