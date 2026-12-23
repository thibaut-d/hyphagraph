"""Known field changes on synthetic data. No provider, live receipt or human score."""

from copy import deepcopy
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.schemas.workbench import Draft, Guidance, Hold
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_review import Command
from app.services.workbench import check_draft
from app.services.workbench_project import Conflict
from app.services.workbench_review import WorkbenchReview
from scripts.kw11_checks import observations
from scripts.kw11_sources import _domain
from tests.test_workbench_contracts import A, B, revision, sample
from tests.test_workbench_contracts import health_domain as health_domain
from tests.test_workbench_contracts import referral_draft as referral_draft
from tests.test_workbench_policy import BROAD, policy
from tests.test_workbench_project import prepare


def test_option_support_is_not_exclusivity(referral: Draft) -> None:
    raw = referral.model_dump(mode="json")
    root, letter, form = raw["assertions"]
    checks = observations("has.pdf", referral)
    assert checks["no_added_exclusivity"] and checks["document_bindings"]
    root["choices"]["exclusivity_anchor_id"] = root["anchor_ids"][1]
    letter["applies_to"], form["applies_to"] = form["applies_to"], letter["applies_to"]
    checks = observations("has.pdf", Draft.model_validate(raw))
    assert checks["permission"] and checks["alternatives"]
    assert not checks["no_added_exclusivity"] and not checks["document_bindings"]


def test_exclusivity_requires_independent_support(health: Domain, referral: Draft) -> None:
    assert not isinstance(check_draft(referral, health)[0].scope, Hold)
    rows = referral.model_dump(mode="json")["assertions"]
    root = rows[0]
    root["choices"]["exclusivity_anchor_id"] = "sim:excerpt:1"
    assert check_draft(sample(health, rows, (A, B)), health)[0].scope == Hold(
        reason="missing_separate_evidence", field="sim:excerpt:1"
    )
    key = "sim:excerpt:2"
    root["anchor_ids"].append(key)
    root["choices"]["exclusivity_anchor_id"] = key
    for extra in (B, B[:24]):
        assert check_draft(sample(health, rows, (A, B, extra)), health)[0].scope == Hold(
            reason="missing_separate_evidence", field=key
        )
    draft = sample(health, rows, (A, B, "Only one route is permitted."))
    assert check_draft(draft, health, confirmed_exclusivity=frozenset([root["revision_id"]]))[
        0
    ].scope == Hold(reason="unverified_exclusivity", field=key)


async def test_exclusive_choice_requires_a_journalled_review(
    db_session: AsyncSession, health: Domain, referral: Draft
) -> None:
    # Only the choice is under review here. Linked document steps would need
    # their own revision bindings before changing the root.
    extra = "Only one route is permitted."
    draft = sample(health, [referral.assertions[0].model_dump(mode="json")], (A, B, extra))
    run = await prepare(async_sessionmaker(db_session.bind, expire_on_commit=False), health, draft)
    p = run.project
    await run.author.save(p, "H0", run.payload(), expected=0)
    await run.worker.save(p, "A0", run.payload(machine=True), expected=0)
    h0 = await run.author.freeze(p, "H0", expected=1)
    a0 = await run.worker.freeze(p, "A0", expected=1)
    review = WorkbenchReview(run.reviewer.sessions, run.reviewer.actor_id)
    await review.record(
        p, policy(h0.snapshot_id, health, draft), policy(a0.snapshot_id, health, draft), expected=0
    )
    original = await review.journal(p, BROAD)
    unit = original.working[0]
    row = unit.assertions[0].model_dump(mode="json")
    row.update(parent_revision_id=row["revision_id"], revision_id="sim:exclusive", origin="manual")
    row["choices"]["exclusivity_anchor_id"] = "sim:excerpt:2"
    row["anchor_ids"].append("sim:excerpt:2")
    row["original_wording"] += " " + extra
    corrected = Guidance.model_validate(row)
    assert isinstance(
        check_draft(draft.model_copy(update={"assertions": (corrected,)}), health)[0].scope, Hold
    )
    cmd = Command(
        comparison=original.comparison.key,
        operation_id=uuid4(),
        target=unit.target,
        action="correct",
        expected=0,
        reason="The separate passage expressly rules out both routes.",
        anchors=corrected.anchor_ids,
        correction=corrected,
    )
    with pytest.raises(Conflict, match="passages"):
        await review.decide(p, BROAD, cmd.model_copy(update={"anchors": corrected.anchor_ids[:-1]}))
    journal = await review.decide(p, BROAD, cmd)
    assert journal.working[0].assertions == (corrected,)
    archive = await review.archive(p, BROAD, original.comparison.key)
    assert await review.replay_archive(p, BROAD, archive.model_dump_json()) == journal


def test_table_study_count_is_not_the_narrative_count() -> None:
    name = "araya.xml"
    passage = "Simulated comparison"
    data = {
        **revision("row", passage),
        "kind": "finding",
        "predicate": "h:mean_difference",
        "roles": [
            {"role": "h:intervention", "concept": "h:acupuncture"},
            {"role": "h:comparator", "concept": "h:sham_or_placebo"},
        ],
        "outcome": "h:pain",
        "unit": "unit:cm",
        "direction": "supports",
        "anchor_ids": ["kw11:araya.xml:0"],
        "qualifiers": [
            *[
                {"kind": "quantity", "dimension": "h:" + dim, "unit": "unit:cm", "value": value}
                for dim, value in (
                    ("estimate", "-1.13"),
                    ("lower95", "-2.09"),
                    ("upper95", "-0.17"),
                )
            ],
            {"kind": "quantity", "dimension": "h:studies", "unit": "unit:count", "value": 9},
            {"kind": "category", "dimension": "h:time", "concept": "h:overall"},
            {"kind": "category", "dimension": "h:certainty", "concept": "h:very_low"},
        ],
    }
    raw = sample(_domain(False, "kw11.1"), [data], (passage,)).model_dump(mode="json")
    raw["anchors"][0]["id"] = "kw11:araya.xml:0"
    assert all(observations(name, Draft.model_validate(raw)).values())
    axes = raw["assertions"][0]["qualifiers"]
    axes[3]["value"] = 8
    axes[2]["value"] = "0.17"
    checks = observations(name, Draft.model_validate(raw))
    assert {key for key, ok in checks.items() if not ok} == {"studies", "interval"}

    revised = _domain(False, "kw11.2")
    narrative = "Simulated narrative"
    table = deepcopy(data)
    table["qualifiers"].extend(
        [
            {"kind": "category", "dimension": "h:aggregation", "concept": "h:overall"},
            {"kind": "unresolved", "dimension": "h:duration", "reason": "not_stated"},
        ]
    )
    table["anchor_ids"] = ["kw11:araya.xml:0"]

    def pair() -> Draft:
        paragraph = deepcopy(table)
        paragraph.update(revision("paragraph", narrative))
        paragraph["roles"][1]["concept"] = "h:comparator_not_stated"
        paragraph["anchor_ids"] = ["kw11:araya.xml:1"]
        paragraph["qualifiers"][3]["value"] = 8
        paragraph["qualifiers"][5] = {
            "kind": "unresolved",
            "dimension": "h:certainty",
            "reason": "not_stated",
        }
        result = sample(revised, [paragraph, table], (passage, narrative)).model_dump(mode="json")
        for i, anchor in enumerate(result["anchors"]):
            anchor["id"] = f"kw11:araya.xml:{i}"
        return Draft.model_validate(result)

    with pytest.raises(ValueError, match="invalid category for h:time"):
        check_draft(pair(), revised)
    table["qualifiers"][4] = {"kind": "unresolved", "dimension": "h:time", "reason": "not_stated"}
    assert all(observations(name, pair()).values())
    assert all(isinstance(item.scope, Hold) for item in check_draft(pair(), revised))
    table["qualifiers"][3]["value"] = 8
    assert not observations(name, pair())["table_studies"]
    table["qualifiers"][4] = {"kind": "category", "dimension": "h:time", "concept": "h:follow_up"}
    assert check_draft(pair(), revised)[1].scope == Hold(
        reason="unresolved_dimension", field="h:duration"
    )
    table["qualifiers"][-1] = {
        "kind": "quantity",
        "dimension": "h:duration",
        "unit": "unit:week",
        "value": 4,
    }
    assert check_draft(pair(), revised)[1].finding_scope is not None
    assert not observations(name, pair())["table_duration"]
