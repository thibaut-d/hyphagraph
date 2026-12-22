"""Unscoped replay on synthetic inputs, captured from 54886c6 before workbench scoping."""

from datetime import UTC, datetime
from types import SimpleNamespace
from uuid import UUID

import pytest

from app.schemas.common_types import JsonObject, ScopeFilter
from app.schemas.relation import RelationRead, RoleRevisionRead
from app.services.inference.claims import compute_claim_inferences, group_claims
from app.services.inference.domains import build_domain_reading

STAMP = datetime(2026, 1, 1, tzinfo=UTC)
PAIN = UUID(int=2)
LINKS = {PAIN: [SimpleNamespace(domain_key="pain", link_type="aspect")]}
SLUGS = {PAIN: "pain"}


def finding(
    number: int,
    *,
    source: int | None = None,
    direction: str = "supports",
    confidence: float = 0.8,
    scope: ScopeFilter | None = None,
    context: JsonObject | None = None,
) -> RelationRead:
    relation_id = UUID(int=100 + number)
    roles = [
        ("agent", UUID(int=1), "intervention"),
        ("target", PAIN, "pain"),
        ("condition", UUID(int=3), "fibromyalgia"),
    ]
    return RelationRead(
        id=relation_id,
        created_at=STAMP,
        updated_at=STAMP,
        source_id=UUID(int=200 + (number if source is None else source)),
        kind="treats",
        direction=direction,
        confidence=confidence,
        scope=scope,
        evidence_context=context,
        roles=[
            RoleRevisionRead(
                id=UUID(int=1000 + 10 * number + index),
                relation_revision_id=relation_id,
                role_type=role,
                entity_id=entity,
                entity_slug=slug,
            )
            for index, (role, entity, slug) in enumerate(roles)
        ],
    )


def test_legacy_claim_ids_and_scores_survive_reordering() -> None:
    """Fixed outputs from the old engine, independent of its key builder."""
    relations = [
        finding(1, scope={"comparator": "exercise", "timeframe": "4 weeks"}),
        finding(2, scope={"comparator": "usual care"}, direction="contradicts"),
        finding(3, scope={"comparator": "placebo"}),
        finding(4, context={"assertion_text": "Pain decreased from baseline."}),
        finding(5, scope={"subgroup.target.location": " Abdominal "}),
    ]
    for inputs in (relations, relations[::-1]):
        claims = compute_claim_inferences(inputs, {})
        assert len(claims) == 4
        by_id = {claim.claim_id: claim for claim in claims}

        active = by_id["40ec19ec7e06f429"]
        assert active.comparator_category == "active"
        assert set(active.comparator_texts) == {"exercise", "usual care"}
        assert set(active.relation_ids) == {relations[0].id, relations[1].id}
        assert (active.score, active.coverage, active.disagreement) == (0.0, 0.8, 1.0)

        placebo = by_id["bf69b1170943f2e6"]
        assert (placebo.comparator_category, placebo.coverage) == ("placebo", 0.4)
        within = by_id["3033d22c493ac1fe"]
        assert (within.comparator_category, within.within_group_count) == ("unspecified", 1)
        assert (within.coverage, within.score) == (0.2, 1.0)
        [qualifier] = by_id["28da9d2764cb443a"].qualifiers
        assert (qualifier.role_type, qualifier.key, qualifier.value) == (
            "target",
            "location",
            "abdominal",
        )


def test_repeated_and_opposing_findings_have_two_votes_but_one_mixed_domain_vote() -> None:
    """Apply the within-group discount before choosing the strongest repeat."""
    relations = [
        finding(1, confidence=1.0, context={"assertion_text": "Pain decreased from baseline."}),
        finding(2, source=1),
        finding(3, source=1, direction="contradicts", confidence=0.4),
    ]
    [claim] = group_claims(relations, {}, designs={})
    exact = claim.to_inference()
    assert exact.counted_studies == 1
    assert (exact.supporting_count, exact.contradicting_count) == (2, 1)
    assert exact.coverage == 0.6
    assert exact.score == pytest.approx(1 / 3)
    assert exact.disagreement == pytest.approx(2 / 3)
    # The two supporting statements share 0.4. The contrary finding keeps 0.2.
    assert claim.effective_weights() == {r.id: 0.2 for r in relations}

    [domain], _ = build_domain_reading(relations, LINKS, {}, SLUGS, designs={})
    assert domain.claim_id == "906862543c78a0c4"
    assert (domain.mixed_studies, domain.neutral_studies) == (1, 0)
    assert (domain.coverage, domain.score, domain.disagreement) == (0.4, 0.0, 0.0)
    assert domain.relation_ids == exact.relation_ids == [r.id for r in relations]


def test_latest_synthesis_sets_trial_cutoff_even_when_an_older_review_leads() -> None:
    relations = [
        finding(1),
        finding(2, direction="contradicts"),
        finding(3),
        finding(4),
        finding(5, direction="contradicts"),
        finding(6),
    ]
    lead, latest, same_year, undated, newer, withdrawn = [r.source_id for r in relations]
    designs: dict[UUID, tuple[str | None, int | None]] = {
        lead: ("meta_analysis", 2018),
        latest: ("systematic_review", 2021),
        same_year: ("trial", 2021),
        undated: ("trial", None),
        newer: ("trial", 2022),
        withdrawn: ("withdrawn", 2023),
    }
    [claim] = group_claims(relations, {}, designs)
    [domain], _ = build_domain_reading(relations, LINKS, {}, SLUGS, designs)
    for result in (claim.to_inference(), domain):
        assert result.lead_source_id == lead
        assert result.review_count == 2 and result.contested
        assert result.set_aside_agreeing == 2
        assert (result.source_count, result.counted_studies) == (6, 2)
        assert result.coverage == 0.8
        assert result.score == pytest.approx(-4 / 9)
        assert result.relation_ids == [r.id for r in relations]

    weights = claim.effective_weights()
    assert {r.source_id: weights[r.id] for r in relations} == pytest.approx(
        {
            lead: 2 / 9,
            latest: 8 / 45,
            same_year: 0.0,
            undated: 0.0,
            newer: 0.4,
            withdrawn: 0.0,
        }
    )
