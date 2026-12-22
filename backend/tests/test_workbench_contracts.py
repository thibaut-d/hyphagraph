"""Synthetic KW-02 inputs. All text and offsets belong to these samples, never a source PDF."""

from hashlib import sha256
from typing import Any

import pytest
from pydantic import ValidationError

from app.schemas.workbench import Draft, Finding, Guidance, Hold, Step
from app.schemas.workbench_domain import Domain
from app.services.workbench import check_draft, parse_proposal, semantic_changes

# English paraphrases of the DES-96 example, using its local revision and option names.
A = "A physician may seek level 2 advice for refractory pain after adequate first-line care."
B = (
    "Depending on pain type, contact a local pain service with the Annex 3 form "
    "or a hospital specialist with a liaison letter."
)
OBSERVATION = "The test specimen was assessed under the specified protocol."
Payload = dict[str, Any]


def sample(domain: Domain, rows: list[Payload], passages: tuple[str, ...]) -> Draft:
    text = "\n".join(passages)
    document = {
        "revision_id": "sim:document:1",
        "document_digest": sha256(text.encode()).hexdigest(),
        "language": "en",
        "issuer": "Synthetic test corpus",
        "jurisdiction": "unknown",
        "representation_id": "sim:normalized:1",
        "text_digest": sha256(text.encode()).hexdigest(),
        "normalized_text": text,
    }
    anchors = []
    for index, excerpt in enumerate(passages):
        start = text.index(excerpt)
        anchors.append(
            {
                "id": f"sim:excerpt:{index}",
                "document_revision_id": document["revision_id"],
                "document_digest": document["document_digest"],
                "representation_id": document["representation_id"],
                "text_digest": document["text_digest"],
                "page": 6,
                "section": "Simulation",
                "original_locator": f"sim:page6:{index}",
                "location": {
                    "kind": "text",
                    "start": start,
                    "end": start + len(excerpt),
                    "excerpt": excerpt,
                },
            }
        )
    return Draft.model_validate(
        {
            "project_id": "sim:demo-pathway",
            "snapshot_id": "sim:Pain-18A",
            "domain_id": domain.id,
            "domain_version": domain.version,
            "documents": [document],
            "anchors": anchors,
            "assertions": rows,
        }
    )


def revision(name: str, *passages: str) -> Payload:
    return {
        "assertion_id": f"sim:{name}",
        "revision_id": f"sim:{name}-1",
        "original_wording": " ".join(passages),
        "creator_id": "sim:extractor",
        "created_at": "2026-12-22T00:00:00Z",
        "origin": "extracted",
        "anchor_ids": [f"sim:excerpt:{int(p == B)}" for p in passages],
    }


def vocabulary(*names: str) -> list[Payload]:
    return [{"id": name, "label": name.split(":")[-1]} for name in names]


@pytest.fixture(name="health")
def health_domain() -> Domain:
    return Domain.model_validate(
        {
            "id": "domain:health",
            "version": "demo-1",
            "concepts": vocabulary(
                "h:physician",
                "h:refractory_pain",
                "h:adequate_level_1_care",
                "h:pain_type",
                "h:local_pain_service",
                "h:hospital_specialty_service",
                "h:liaison_letter",
                "h:request_form_annex_3",
            ),
            "predicates": [
                {
                    "id": "h:refer_to_level_2",
                    "label": "Seek advice",
                    "kind": "recommendation",
                    "roles": [{"role": "h:actor", "allowed": ["h:physician"]}],
                },
                {
                    "id": "h:associated_document",
                    "label": "Attach a document",
                    "kind": "step",
                    "requires_choice": True,
                    "roles": [
                        {
                            "role": "h:document",
                            "allowed": ["h:liaison_letter", "h:request_form_annex_3"],
                        }
                    ],
                },
            ],
        }
    )


@pytest.fixture(name="referral")
def referral_draft(health: Domain) -> Draft:
    root = {
        **revision("R17", A, B),
        "kind": "recommendation",
        "predicate": "h:refer_to_level_2",
        "roles": [{"role": "h:actor", "concept": "h:physician"}],
        "actor_role": "h:actor",
        "modality": "may",
        "polarity": "positive",
        "grade": "unverified",
        "guard": {
            "op": "all_of",
            "terms": [
                {"op": "condition", "concept": "h:refractory_pain"},
                {"op": "condition", "concept": "h:adequate_level_1_care"},
            ],
        },
        "exceptions": {"op": "state", "value": "unknown"},
        "choices": {
            "operator": "any_of",
            "selection_context": "h:pain_type",
            "options": [
                {"id": "h:sdc", "destination": "h:local_pain_service"},
                {"id": "h:specialist", "destination": "h:hospital_specialty_service"},
            ],
        },
    }
    steps = [
        {
            **revision(name, B),
            "kind": "step",
            "predicate": "h:associated_document",
            "roles": [{"role": "h:document", "concept": document}],
            "applies_to": {"revision_id": "sim:R17-1", "option_ids": [option]},
        }
        for name, document, option in [
            ("R18", "h:liaison_letter", "h:specialist"),
            ("R19", "h:request_form_annex_3", "h:sdc"),
        ]
    ]
    return sample(health, [root, *steps], (A, B))


def test_untyped_proposals_are_held_and_guidance_has_no_finding_scope(
    referral: Draft,
    health: Domain,
) -> None:
    raw = referral.assertions[0].model_dump(mode="json")
    parsed = parse_proposal(raw)
    assert isinstance(parsed, Guidance) and parsed.modality == "may"
    assert parsed == referral.assertions[0]
    assert parsed.choices and parsed.choices.exclusivity_anchor_id is None
    del raw["kind"]
    assert parse_proposal(raw) == Hold(reason="missing_kind", field="kind")
    assert parse_proposal({**raw, "kind": "advice"}) == Hold(
        reason="unsupported_kind", field="kind"
    )
    with pytest.raises(ValidationError):
        parse_proposal({**raw, "kind": "finding"})

    replay = Draft.model_validate_json(referral.model_dump_json())
    checked = check_draft(replay, health)
    assert all(c.finding_scope is None for c in checked)
    assert [c.assertion.anchor_ids for c in checked] == [
        ("sim:excerpt:0", "sim:excerpt:1"),
        ("sim:excerpt:1",),
        ("sim:excerpt:1",),
    ]
    assert [
        (r.roles[0].concept, r.applies_to.option_ids)
        for r in replay.assertions
        if isinstance(r, Step) and r.applies_to
    ] == [
        ("h:liaison_letter", ("h:specialist",)),
        ("h:request_form_annex_3", ("h:sdc",)),
    ]


@pytest.mark.parametrize(
    ("index", "path", "replacement"),
    [
        (0, "modality", "must"),
        (0, "polarity", "negative"),
        (0, "choices.operator", "all_of"),
        (0, "guard.op", "any_of"),
        (0, "exceptions.value", "false"),
        (0, "exceptions.value", "not_stated"),
        (0, "exceptions.value", "inapplicable"),
        (1, "applies_to.option_ids", ["h:specialist", "h:sdc"]),
        (2, "applies_to.option_ids", ["h:specialist"]),
    ],
)
def test_report_semantic_differences(
    referral: Draft,
    health: Domain,
    index: int,
    path: str,
    replacement: object,
) -> None:
    payload = referral.model_dump(mode="json")
    target = payload["assertions"][index]
    keys = path.split(".")
    for key in keys[:-1]:
        target = target[key]
    target[keys[-1]] = replacement
    before = check_draft(referral, health)[index]
    after = check_draft(Draft.model_validate(payload), health)[index]
    assert semantic_changes(before, after) == (path,)


def test_order_of_alternatives_and_conjuncts_is_immaterial(referral: Draft, health: Domain) -> None:
    payload = referral.model_dump(mode="json")
    root = payload["assertions"][0]
    root["guard"]["terms"].reverse()
    root["choices"]["options"].reverse()
    root["original_wording"] = "Another paraphrase"
    first = check_draft(referral, health)[0]
    other = check_draft(Draft.model_validate(payload), health)[0]
    assert semantic_changes(first, other) == ()


@pytest.mark.parametrize(
    ("path", "invalid", "error"),
    [
        ("domain_version", "other", "domain version"),
        ("documents.0.normalized_text", "tampered", "digest"),
        ("anchors.0.document_revision_id", "sim:other", "representation"),
        ("anchors.1.document_digest", "0" * 64, "representation"),
        ("anchors.0.location.excerpt", "X" * len(A), "passage"),
        ("anchors.0.location.start", 5, "offsets"),
        ("assertions.0.revision_id", "sim:R17-2", "missing choice revision"),
        ("assertions.0.anchor_ids", ["sim:other"], "unknown anchor"),
        ("assertions.0.roles.0.concept", "h:pain_type", "invalid participant"),
        ("assertions.0.choices.options.0.id", "h:specialist", "duplicate option"),
        ("assertions.0.choices.exclusivity_anchor_id", "sim:other", "exclusivity"),
        ("assertions.0.guard", {"op": "reference", "revision_id": "sim:R18-1"}, "cyclic"),
        (
            "assertions.0.guard",
            {"op": "not", "term": {"op": "reference", "revision_id": "sim:stale"}},
            "outside",
        ),
        ("assertions.1.applies_to", None, "required choice binding"),
        ("assertions.1.applies_to.option_ids", ["h:other"], "outside"),
        ("assertions.2.applies_to.option_ids", [], "at least 1"),
    ],
)
def test_invalid_draft_is_rejected(
    referral: Draft, health: Domain, path: str, invalid: object, error: str
) -> None:
    payload = referral.model_dump(mode="json")
    keys = path.split(".")
    target: Any = payload
    for key in keys[:-1]:
        target = target[int(key) if key.isdigit() else key]
    target[keys[-1]] = invalid
    with pytest.raises(ValueError, match=error):
        check_draft(Draft.model_validate(payload), health)


def experiment(
    subject: str,
    axes: list[Payload],
    outcomes: dict[str, str],
    *,
    extra: tuple[str, ...] | list[str] = (),
) -> Domain:
    concepts = vocabulary(subject, *outcomes, *extra)
    concepts[0]["aliases"] = ["test:alias"]
    return Domain.model_validate(
        {
            "id": f"domain:{subject}",
            "version": "2026.1",
            "concepts": concepts,
            "predicates": [
                {
                    "id": "test:measurement",
                    "label": "Measurement",
                    "kind": "finding",
                    "roles": [{"role": "test:subject", "allowed": [subject]}],
                    "dimensions": axes,
                    "outcomes": [{"concept": c, "unit": u} for c, u in outcomes.items()],
                }
            ],
        }
    )


def observation(subject: str, outcome: str, unit: str, *qualifiers: Payload) -> Payload:
    return {
        **revision("test", OBSERVATION),
        "kind": "finding",
        "predicate": "test:measurement",
        "roles": [{"role": "test:subject", "concept": subject}],
        "direction": "supports",
        "outcome": outcome,
        "unit": unit,
        "qualifiers": qualifiers,
    }


def category(dimension: str, value: str) -> Payload:
    return {"kind": "category", "dimension": dimension, "concept": value}


def quantity(dimension: str, value: str, unit: str) -> Payload:
    return {"kind": "quantity", "dimension": dimension, "value": value, "unit": unit}


def test_ai_dataset_revision_separates_scopes_and_opposition_does_not() -> None:
    datasets = ["d1:dataset", "d2:dataset"]
    domain = experiment(
        "ai:model-a",
        [
            {"id": "ai:dataset", "label": "Dataset D", "kind": "category", "allowed": datasets},
            {"id": "ai:split", "label": "Split", "kind": "category", "allowed": ["ai:test"]},
        ],
        {"ai:exact-match": "unit:percent"},
        extra=[*datasets, "ai:test"],
    )
    rows = [
        observation(
            "ai:model-a",
            "ai:exact-match",
            "unit:percent",
            category("ai:dataset", dataset),
            category("ai:split", "ai:test"),
        )
        for dataset in datasets
    ]
    first, second = [check_draft(sample(domain, [row], (OBSERVATION,)), domain)[0] for row in rows]
    assert first.finding_scope and second.finding_scope
    assert semantic_changes(first, second) == ("qualifiers",)
    opposite = {
        **rows[0],
        "direction": "contradicts",
        "roles": [{"role": "test:subject", "concept": "test:alias"}],
    }
    other = check_draft(sample(domain, [opposite], (OBSERVATION,)), domain)[0]
    assert first.finding_scope == other.finding_scope
    assert semantic_changes(first, other) == ("direction",)
    assert other.assertion.roles[0].concept == "test:alias"


def test_process_cost_and_yield_never_share_a_scope_or_unit() -> None:
    outcomes = {"p:yield": "unit:percent", "p:cost": "unit:eur-per-unit"}
    domain = experiment(
        "p:process",
        [{"id": "p:feed", "label": "Feed rate", "kind": "quantity", "unit": "unit:kg-hour"}],
        outcomes,
    )
    rows = [
        observation("p:process", metric, unit, quantity("p:feed", "10", "unit:kg-hour"))
        for metric, unit in outcomes.items()
    ]
    a, b = [check_draft(sample(domain, [row], (OBSERVATION,)), domain)[0] for row in rows]
    assert a.finding_scope and b.finding_scope and a.finding_scope != b.finding_scope
    assert semantic_changes(a, b) == ("outcome", "unit")
    rows[0]["unit"] = "unit:eur-per-unit"
    with pytest.raises(ValueError, match="incompatible outcome"):
        check_draft(sample(domain, [rows[0]], (OBSERVATION,)), domain)


def test_material_temperature_requires_a_trusted_conversion() -> None:
    axis = {
        "id": "m:temperature",
        "label": "Temperature",
        "kind": "quantity",
        "unit": "unit:C",
        "alternatives": [
            {
                "unit": "unit:K",
                "conversion": {
                    "reference": "sim:verified-k-to-c",
                    "multiplier": "1",
                    "offset": "-273.15",
                },
            }
        ],
    }
    domain = experiment(
        "m:specimen",
        [
            axis,
            {"id": "m:protocol", "kind": "category", "label": "Protocol", "allowed": ["m:X"]},
        ],
        {"m:strength": "unit:MPa"},
        extra=["m:X"],
    )

    def specimen(q: Payload) -> Draft:
        row = observation("m:specimen", "m:strength", "unit:MPa", q, category("m:protocol", "m:X"))
        return sample(domain, [row], (OBSERVATION,))

    cold = specimen(quantity("m:temperature", "20", "unit:C"))
    kelvin = specimen(quantity("m:temperature", "293.15", "unit:K"))
    hot = specimen(quantity("m:temperature", "200", "unit:C"))
    c, k, h = [check_draft(d, domain)[0] for d in (cold, kelvin, hot)]
    assert c.finding_scope and h.finding_scope
    assert c.finding_scope == k.finding_scope != h.finding_scope
    assert isinstance(k.assertion, Finding)
    assert k.assertion.qualifiers == kelvin.assertions[0].qualifiers

    config = domain.model_dump(mode="json")
    del config["predicates"][0]["dimensions"][0]["alternatives"][0]["conversion"]
    [held] = check_draft(kelvin, Domain.model_validate(config))
    assert held.scope == Hold(reason="unverified_unit", field="m:temperature")
    assert held.finding_scope is None
    with pytest.raises(ValueError, match="held"):
        semantic_changes(c, held)
    missing = specimen({"kind": "unresolved", "dimension": "m:temperature", "reason": "unknown"})
    assert check_draft(missing, domain)[0].finding_scope is None
    with pytest.raises(ValueError, match="incompatible unit"):
        check_draft(specimen(quantity("m:temperature", "20", "unit:kg")), domain)


def test_ambiguous_alias_is_rejected(health: Domain) -> None:
    config = health.model_dump(mode="json")
    config["concepts"][1]["aliases"] = ["h:physician"]
    with pytest.raises(ValidationError, match="duplicate concept or alias"):
        Domain.model_validate(config)


def test_exact_comparator_and_time_horizon_separate_otherwise_identical_findings() -> None:
    controls = ["h:exercise", "h:usual-care"]
    domain = experiment(
        "h:therapy",
        [
            {"id": "h:control", "kind": "category", "label": "Comparator", "allowed": controls},
            {"id": "h:horizon", "kind": "quantity", "label": "Follow-up", "unit": "unit:week"},
        ],
        {"h:pain": "unit:point"},
        extra=controls,
    )
    keys = set()
    for control in controls:
        for weeks in ("4", "12"):
            row = observation(
                "h:therapy",
                "h:pain",
                "unit:point",
                category("h:control", control),
                quantity("h:horizon", weeks, "unit:week"),
            )
            [result] = check_draft(sample(domain, [row], (OBSERVATION,)), domain)
            assert result.finding_scope is not None
            keys.add(result.finding_scope)
    assert len(keys) == 4


def test_ordered_steps_keep_order_and_guards_keep_negation() -> None:
    role = {"role": "p:operator", "concept": "p:technician"}
    domain = Domain.model_validate(
        {
            "id": "domain:operations",
            "version": "2026.1",
            "concepts": vocabulary("p:technician", "p:offline"),
            "predicates": [
                {
                    "id": f"p:{name}",
                    "label": name,
                    "kind": kind,
                    "roles": [{"role": "p:operator", "allowed": ["p:technician"]}],
                }
                for name, kind in [("prepare", "rule"), ("open", "step"), ("inspect", "step")]
            ],
        }
    )
    text = "When online, open the panel and inspect the indicator."
    rows = [
        {**revision(name, text), "kind": "step", "predicate": f"p:{name}", "roles": [role]}
        for name in ("open", "inspect")
    ]
    rule = {
        **revision("prepare", text),
        "kind": "rule",
        "predicate": "p:prepare",
        "roles": [role],
        "guard": {"op": "not", "term": {"op": "condition", "concept": "p:offline"}},
        "ordered_steps": [r["revision_id"] for r in rows],
    }
    original = check_draft(sample(domain, [rule, *rows], (text,)), domain)[0]
    reversed_rule = {**rule, "ordered_steps": ["sim:inspect-1", "sim:open-1"]}
    changed = check_draft(sample(domain, [reversed_rule, *rows], (text,)), domain)[0]
    assert semantic_changes(original, changed) == ("ordered_steps",)
    assert original.finding_scope is None


def test_nested_guards_are_bounded(health: Domain, referral: Draft) -> None:
    payload = referral.model_dump(mode="json")
    guard = payload["assertions"][0]["guard"]
    for _ in range(32):
        guard = {"op": "not", "term": guard}
    payload["assertions"][0]["guard"] = guard
    with pytest.raises(ValueError, match="guard too deep"):
        check_draft(Draft.model_validate(payload), health)


@pytest.mark.parametrize(
    "locator",
    [
        {
            "kind": "table",
            "row": 1,
            "column": 2,
            "headers": ["Load"],
            "unit": "unit:N",
            "value": "5",
        },
        {
            "kind": "diagram",
            "left": 50,
            "top": 30,
            "width": 100,
            "height": 60,
            "label": "Proceed",
            "start_node": "sim:entry",
            "end_node": "sim:exit",
        },
    ],
)
def test_non_text_locators_survive_round_trip(locator: Payload, referral: Draft) -> None:
    payload = referral.model_dump(mode="json")
    payload["anchors"][0]["location"] = locator
    draft = Draft.model_validate(payload)
    assert (
        Draft.model_validate_json(draft.model_dump_json())
        .anchors[0]
        .location.model_dump(mode="json")
        == locator
    )
