import hashlib
import json
from collections import Counter
from urllib.parse import urlparse

import pytest
from pydantic import ValidationError
from sqlalchemy import select

from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.source_revision import SourceRevision
from app.models.staged_extraction import StagedExtraction
from app.services.inference.claims import group_claims
from app.services.relation_service import RelationService
from scripts.import_pain_guidance import Bundle, Concept, Document, Item, ingest
from scripts.prepare_pain_guidance import REGISTER, pages_for, read_tsv


def example() -> Bundle:
    passage = "Example panel advises against routine example therapy for example pain."
    item = Item(
        document="example",
        locator="A1",
        page=7,
        start=0,
        end=len(passage),
        conditions="example-pain",
        targets="example-therapy",
        position="défavorable",
        grade="Consensus",
        statement_fr="Le comité déconseille ce traitement de routine.",
        span=passage,
    )
    doc = Document(
        key="example",
        title="Example panel",
        issuer="Test",
        year=2025,
        jurisdiction="US",
        kind="guideline",
        scope="Adults",
        topic="example",
        format="pdf",
        url="https://example.org/guide.pdf",
        sha256=hashlib.sha256(passage.encode()).hexdigest(),
        items=[item],
    )
    return Bundle(
        sources=[doc],
        concepts=[
            Concept(slug="example-pain", category="symptom", mention="example pain"),
            Concept(slug="example-therapy", category="treatment", mention="example therapy"),
        ],
    )


def test_register_coverage_and_positions():
    rows = read_tsv("statements.tsv")
    assert len({(r["document"], r["locator"]) for r in rows}) == len(rows)
    has = {r["locator"]: r for r in rows if r["document"] == "fm"}
    assert set(has) == {f"R.{i}" for i in range(1, 115)}
    assert Counter(r["grade"] for r in has.values()) == {"AE": 114}
    assert has["R.106"]["position"] == "insuffisant"
    assert has["R.74"]["position"] == "défavorable"
    assert has["R.72"]["statement_fr"] != has["R.73"]["statement_fr"]
    assert any(
        r["document"] == "ac" and r["targets"] == "acupuncture" and r["position"] == "option"
        for r in rows
    )


def test_federal_guidance_preserves_population_strength_and_provenance():
    docs = json.loads((REGISTER / "sources.json").read_text(encoding="utf-8"))
    # PubMed and government sites also host publications from private societies.
    publishers = {
        "CDC": "www.cdc.gov",
        "VA/DoD": "www.healthquality.va.gov",
        "NIH · NIAMS": "www.niams.nih.gov",
        "NIH · NIDCR": "www.nidcr.nih.gov",
        "NIH · NIDDK": "www.niddk.nih.gov",
        "FDA": "www.fda.gov",
        "HHS": "www.hhs.gov",
    }
    federal = {d["key"]: d for d in docs if d["issuer"] in publishers}
    for doc in federal.values():
        assert doc["jurisdiction"] == "US"
        assert urlparse(doc["url"]).hostname == publishers[doc["issuer"]]
    assert {k: d["pmid"] for k, d in federal.items() if "pmid" in d} == {"cdc": "36327391"}
    rows = [r for r in read_tsv("statements.tsv") if r["document"] in federal]
    assert Counter(federal[r["document"]]["kind"] for r in rows) == {
        "guideline": 84,
        "task_force_report": 22,
        "patient_guidance": 33,
        "safety_communication": 3,
    }
    cmi = {r["locator"]: r for r in rows if r["document"] == "cmi"}
    assert set(cmi) == {"Rec. 1"} | {f"Rec. {i}" for i in range(3, 28)}
    for r in cmi.values():
        assert "chronic-multisymptom-illness" in r["conditions"].split(",")
        assert "CMI" in r["statement_fr"]
    assert set(cmi["Rec. 7"]["conditions"].split(",")) == {
        "chronic-multisymptom-illness",
        "irritable-bowel-syndrome",
        "fibromyalgia",
    }
    positions = {
        "Strong against": "défavorable",
        "Weak against": "défavorable",
        "Neither for nor against": "insuffisant",
        "Weak for": "favorable",
        "Strong for": "favorable",
    }
    for r in rows:
        if r["document"] in {"cmi", "cot"}:
            assert r["position"] == positions[r["grade"]]
        if federal[r["document"]]["kind"] != "guideline":
            assert not r["grade"]
        if r["document"] == "fdags":
            assert r["conditions"] == "respiratory-depression"


def test_international_coverage_and_population_boundaries():
    rows = read_tsv("statements.tsv")

    def items(key):
        return {r["locator"]: r for r in rows if r["document"] == key}

    assert set(items("ng")) == {f"1.1.{i}" for i in range(1, 24)} | {
        f"1.2.{i}" for i in range(1, 16)
    }
    assert items("ng")["1.2.10"]["position"] == "défavorable"
    assert items("ng")["1.2.11"]["position"] == "orientation"
    assert Counter(r["grade"] for r in items("sign").values()) == {
        "Good-practice point": 28,
        "R": 25,
        "": 2,
    }
    assert len(items("who")) == 37
    assert items("who")["Tab. 1 · D.1.8"]["position"] == "insuffisant"
    assert items("who")["Tab. 1 · D.1.1"]["position"] == "défavorable"
    assert all(r["conditions"] == "chronic-low-back-pain" for r in items("who").values())
    cdc = items("cdc")
    assert {f"Rec. {i}" for i in range(1, 13)} <= set(cdc)
    assert cdc["Rec. 3"]["grade"] == "A · type 4"
    assert {k for k, r in cdc.items() if r["conditions"] == "acute-pain"} == {"Rec. 1", "Rec. 6"}


def test_pdf_transcript_requires_explicit_source_and_page(tmp_path):
    doc = example().sources[0]
    doc.format = "pdf_transcript"
    assert doc.link(doc.items[0]).endswith("#page=7")
    data = {"url": doc.url, "pages": {"7": doc.items[0].span}}
    (tmp_path / "example.pages.json").write_text(json.dumps(data))
    assert pages_for(doc.model_dump(), {7}, tmp_path) == {7: doc.items[0].span}
    with pytest.raises(KeyError):
        pages_for(doc.model_dump(), {6}, tmp_path)
    doc.url = "https://example.org/different.pdf"
    with pytest.raises(ValueError, match="URL mismatch"):
        pages_for(doc.model_dump(), {7}, tmp_path)


@pytest.mark.parametrize(
    "kind", ["patient_guidance", "safety_communication", "assessment_tool", "task_force_report"]
)
async def test_public_information_is_not_graded_or_counted_as_a_trial(db_session, test_user, kind):
    bundle = example()
    doc = bundle.sources[0]
    doc.kind = kind
    doc.format = "html"
    doc.items[0].grade = ""
    await ingest(db_session, bundle, test_user.id)
    source = await db_session.scalar(select(SourceRevision).where(SourceRevision.is_current))
    assert source.kind == "report"
    assert source.source_metadata["guidance_type"] == kind
    assert source.source_metadata["source"] == "publisher"
    assert "pmid" not in source.source_metadata
    [relation] = await RelationService(db_session).list_by_source(source.source_id)
    assert relation.scope["passage_url"] == doc.url
    assert relation.scope["guidance_type"] == kind
    assert relation.scope["guidance_grade"] is None
    assert relation.evidence_context["study_design"] == "background"
    [claim] = group_claims([relation], {})
    assert claim.source_votes() == []


def test_changed_passage_or_duplicate_locator_fails():
    payload = example().model_dump()
    rows = payload["sources"][0]["items"]
    rows[0]["span"] = rows[0]["span"].replace("panel", "group")
    with pytest.raises(ValidationError, match="digest mismatch"):
        Bundle.model_validate(payload)
    rows.append(rows[0])
    with pytest.raises(ValidationError, match="duplicate locator"):
        Bundle.model_validate(payload)


async def test_exact_passage_attribution_no_vote_and_no_duplicates(db_session, test_user):
    bundle = example()
    first = await ingest(db_session, bundle, test_user.id)
    assert first[1]["added"] == 1
    second = await ingest(db_session, bundle, test_user.id)
    assert not second[1]["new_source"] and second[1]["added"] == 0
    [source] = (
        await db_session.scalars(select(SourceRevision).where(SourceRevision.is_current.is_(True)))
    ).all()
    assert source.kind == "guideline" and "pmid" not in source.source_metadata
    assert source.created_by_user_id == test_user.id
    [relation] = await RelationService(db_session).list_by_source(source.source_id)
    assert relation.evidence_context["statement_kind"] == "background"
    assert relation.evidence_context["study_design"] == "guideline"
    assert relation.scope["passage_url"].endswith("#page=7")
    assert relation.scope["guidance_position"] == "défavorable"
    revision = await db_session.get(RelationRevision, relation.roles[0].relation_revision_id)
    assert revision.created_by_user_id == test_user.id
    assert relation.llm_review_status == "auto_verified"
    assert {r.entity_slug for r in relation.roles} == {"example-pain", "example-therapy"}
    [claim] = group_claims([relation], {})
    assert claim.source_votes() == []
    staged = await db_session.scalar(
        select(StagedExtraction).where(StagedExtraction.materialized_relation_id == relation.id)
    )
    assert staged.matched_span in source.document_text
    assert staged.auto_approved and staged.reviewed_by is None

    base = await db_session.get(Relation, relation.id)
    base.is_rejected = True
    await db_session.flush()
    with pytest.raises(ValueError, match="previous import"):
        await ingest(db_session, bundle, test_user.id)


async def test_mismatch_and_missing_concept_fail_closed(db_session, test_user):
    bundle = example()
    await ingest(db_session, bundle, test_user.id)
    other = example()
    other.sources[0].items[0].statement_fr = "Texte modifié."
    with pytest.raises(ValueError, match="does not match"):
        await ingest(db_session, other, test_user.id)
    other.sources[0].items[0].span = "Absent from this source."
    with pytest.raises(ValueError, match="source conflict"):
        await ingest(db_session, other, test_user.id)
    bundle.sources[0].items[0].targets = "missing-target"
    with pytest.raises(ValueError, match="Unmapped concept"):
        await ingest(db_session, bundle, test_user.id)


async def test_append_requires_intact_prefix_preserves_source_history_and_replays(
    db_session, test_user
):
    bundle = example()
    initial = await ingest(db_session, bundle, test_user.id)
    source = await db_session.scalar(select(SourceRevision).where(SourceRevision.is_current))
    original_text = source.document_text
    service = RelationService(db_session)
    [original] = await service.list_by_source(source.source_id)
    doc = bundle.sources[0]
    doc.previous_sha256 = doc.sha256
    span = "The panel suggests a second example therapy for example pain."
    doc.items.append(
        doc.items[0].model_copy(
            update={
                "locator": "A2",
                "span": span,
                "end": len(span),
                "statement_fr": "Autre option proposée.",
            }
        )
    )
    doc.sha256 = hashlib.sha256("\n".join(r.span for r in doc.items).encode()).hexdigest()
    altered = bundle.model_copy(deep=True)
    altered.sources[0].items[0].grade = "Changed"
    with pytest.raises(ValueError, match="unsafe extension"):
        await ingest(db_session, altered, test_user.id)
    added = await ingest(db_session, bundle, test_user.id)
    assert added[1]["extended"] and added[1]["added"] == 1
    assert added[1]["source"] == initial[1]["source"]
    await db_session.refresh(source)
    assert not source.is_current and source.document_text == original_text
    updated = await db_session.scalar(select(SourceRevision).where(SourceRevision.is_current))
    assert updated.created_by_user_id == test_user.id
    assert updated.source_metadata["passages_sha256"] == doc.sha256
    assert updated.document_text.startswith(original_text) and span in updated.document_text
    assert original.id in {r.id for r in await service.list_by_source(source.source_id)}
    replay = await ingest(db_session, bundle, test_user.id)
    assert replay[1]["added"] == 0 and not replay[1]["extended"]


def test_has_consultation_passages_preserve_document_scope_and_prefix():
    docs = {d["key"]: d for d in json.loads((REGISTER / "sources.json").read_text(encoding="utf-8"))}
    rows = read_tsv("statements.tsv")
    path = [r for r in rows if r["document"] == "path"]
    assert docs["path"]["previous_sha256"] == (
        "1a6ab5a23ff333e220eddb6a0b2963b61d884446b49f86d72b09d574febb454a"
    )
    assert [(r["page"], r["conditions"]) for r in path[16:19]] == [
        ("31", "chronic-neuropathic-pain"),
        ("32", "cancer-related-pain"),
        ("17", "cancer-related-pain"),
    ]
    cancer = [r for r in rows if r["document"] == "oncopain"]
    assert len(cancer) == 2 and docs["oncopain"]["url"] != docs["opi"]["url"]
    assert all(r["page"] == "1" and r["conditions"] == "cancer-related-pain" for r in cancer)
    for document, condition, page in (
        ("gonalgie", "knee-osteoarthritis", "5"),
        ("apsarthrose", "hip-osteoarthritis", "6"),
    ):
        [row] = [r for r in rows if r["document"] == document]
        assert row["conditions"] == condition and row["page"] == page
