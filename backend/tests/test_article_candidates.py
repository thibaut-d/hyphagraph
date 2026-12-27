import hashlib
import json
from types import SimpleNamespace
from uuid import UUID, uuid4

import pytest
from pydantic import ValidationError

from app.schemas.passage import ArticleCandidateEntry, TranscriptionRef
from app.schemas.relation import RelationRead
from app.services import publication_passages as service
from scripts.verify_article_candidates import verify


@pytest.fixture
def selection(monkeypatch):
    entry = next(iter(service.candidate_index().values())).model_copy(deep=True)
    role = SimpleNamespace(
        role_type="agent",
        entity_slug=entry.subject,
        relation_revision_id=entry.relation_revision_id,
    )
    row = RelationRead.model_construct(
        id=entry.relation_id,
        source_id=entry.source_id,
        kind="effect",
        direction="supports",
        scope={"subgroup": "supervised"},
        evidence_context={"assertion_text": "The original note", "statistical_support": "SMD"},
        created_with_llm="fixture",
        status="confirmed",
        roles=[role],
    )
    ref = TranscriptionRef(
        pmid=entry.pmid,
        pmcid=entry.pmcid,
        source_revision_id=entry.source_revision_id,
        relation_revision_id=entry.relation_revision_id,
        line=entry.line,
    )
    entry.finding_sha256 = service.finding_key(row)
    entry.title_sha256 = service.digest("Title")
    monkeypatch.setattr(service, "candidate_index", lambda: {entry.relation_id: entry})
    monkeypatch.setattr(service, "article_index", lambda: {})
    return entry, row, ref


def test_candidate_is_distinct_from_note_and_absent_from_legacy_responses(selection):
    entry, row, ref = selection
    assert "article_candidate" not in ref.model_dump(mode="json")
    service.attach_candidate(ref, row, service.finding_key(row), "Title", entry.doi)
    assert ref.article is None and not ref.ambiguous
    assert ref.article_candidate == entry.candidate
    assert ref.article_candidate.status == "candidate"
    assert not ref.article_candidate.human_reviewed
    assert ref.article_candidate.column is None
    assert ref.article_candidate.excerpt not in row.evidence_context["assertion_text"]
    with pytest.raises(ValidationError):
        TranscriptionRef.model_validate({**ref.model_dump(), "ambiguous": True})


@pytest.mark.parametrize(
    "change",
    [
        "relation_id",
        "source_id",
        "relation_revision",
        "source_revision",
        "line",
        "pmid",
        "pmcid",
        "title",
        "doi",
        "subject",
        "scope",
        "direction",
        "role",
        "assertion",
        "support",
        "draft",
        "ambiguous",
        "mixed_roles",
        "no_model",
    ],
)
def test_no_candidate_for_other_identity_or_evidence(selection, change):
    entry, row, ref = selection
    title, doi = "Title", entry.doi
    match change:
        case "relation_id":
            row.id = uuid4()
        case "source_id":
            row.source_id = uuid4()
        case "relation_revision":
            ref.relation_revision_id = uuid4()
            row.roles[0].relation_revision_id = ref.relation_revision_id
        case "source_revision":
            ref.source_revision_id = uuid4()
        case "line":
            ref.line += 1
        case "pmid":
            ref.pmid = "123"
        case "pmcid":
            ref.pmcid = "PMC123"
        case "title":
            title = "Other"
        case "doi":
            doi = "other"
        case "subject":
            entry.subject = "other"
        case "scope":
            row.scope["subgroup"] = "unsupervised"
        case "direction":
            row.direction = "contradicts"
        case "role":
            row.roles[0].role_type = "target"
        case "assertion":
            row.evidence_context["assertion_text"] = "New note"
        case "support":
            row.evidence_context["statistical_support"] = "RR"
        case "draft":
            row.status = "draft"
        case "ambiguous":
            ref.ambiguous = True
        case "mixed_roles":
            row.roles[0].relation_revision_id = uuid4()
        case "no_model":
            row.created_with_llm = None
    service.attach_candidate(ref, row, service.finding_key(row), title, doi)
    assert ref.article_candidate is None


@pytest.mark.parametrize("collision", ["ambiguous", "matches", "new_document"])
def test_never_compete_with_prior_index(selection, monkeypatch, collision):
    entry, row, ref = selection
    edition = SimpleNamespace(
        pmcid=entry.pmcid,
        doi=entry.doi,
        document_sha256=entry.candidate.document_sha256,
        ambiguous=[],
        matches={},
    )
    if collision == "new_document":
        edition.document_sha256 = "a" * 64
    else:
        setattr(edition, collision, [entry.finding_sha256])
    monkeypatch.setattr(service, "article_index", lambda: {entry.pmid: edition})
    service.attach_candidate(ref, row, service.finding_key(row), "Title", entry.doi)
    assert not ref.article_candidate


def test_replay_checks_edition_metadata_context_and_unicode_span(selection):
    entry, _, _ = selection
    raw = f"""<pmc-articleset><article><front><article-meta>
    <article-id pub-id-type="pmid">{entry.pmid}</article-id>
    <article-id pub-id-type="pmcid">{entry.pmcid}</article-id>
    <article-id pub-id-type="doi">{entry.doi}</article-id>
    </article-meta></front><body><sec id="s"><title>Comparison</title>
    <p>Two arms. <bold>Supervised</bold> −0.68. Other −0.68.</p></sec></body>
    </article></pmc-articleset>""".encode()
    full, quote = "Two arms. Supervised −0.68. Other −0.68.", "Supervised −0.68."
    record = entry.model_dump()
    record["context_length"] = len(full)
    record["candidate"].update(
        kind="paragraph",
        block="s",
        label="Comparison",
        position=1,
        start=full.index(quote),
        length=len(quote),
        excerpt=quote,
        excerpt_sha256=service.digest(quote),
        context_sha256=service.digest(full),
        document_sha256=hashlib.sha256(raw).hexdigest(),
    )
    verify(ArticleCandidateEntry.model_validate(record), raw)
    for field, value in {
        "kind": "row",
        "block": "absent",
        "position": 2,
        "column": 1,
        "label": "Other",
        "preceding_label": "Other",
        "start": 2,
        "length": 1,
        "excerpt": "Unobserved",
        "document_sha256": "c" * 64,
        "context_sha256": "d" * 64,
        "excerpt_sha256": "e" * 64,
        "status": "approved",
        "human_reviewed": True,
        "model": "",
        "checked_on": "invalid",
    }.items():
        changed = {**record, "candidate": {**record["candidate"], field: value}}
        with pytest.raises(ValueError):
            verify(ArticleCandidateEntry.model_validate(changed), raw)


def test_candidate_index_rejects_duplicate_bindings_and_wrong_hash(tmp_path, monkeypatch):
    sample = next(iter(service.candidate_index().values())).model_dump(mode="json")
    path = tmp_path / "manifest.json"
    monkeypatch.setattr(service, "CANDIDATES", path)
    path.write_text(json.dumps([sample, sample]))
    with pytest.raises(ValueError, match="Ambiguous"):
        service.candidate_index.__wrapped__()
    sample["candidate"]["excerpt_sha256"] = "f" * 64
    path.write_text(json.dumps([sample]))
    with pytest.raises(ValueError, match="excerpt"):
        service.candidate_index.__wrapped__()


def test_supervised_arm_not_the_other_arm_with_identical_estimates():
    entry = service.candidate_index()[UUID("08a1e3e4-8268-4052-b68a-e9ba6af6fa07")]
    point = entry.candidate
    estimate = "(SMD = −0.68, 95% CI = [-1.14, −0.22]),"
    assert (entry.pmcid, point.block, point.position) == ("PMC12864062", "s3-3-1-2", 1)
    assert point.excerpt == "AE + SE + Supervise " + estimate
    assert point.excerpt_sha256 != service.digest("AE + SE " + estimate)
    assert point.label == "BASDAI"
    assert point.start == 1276


def test_withdrawals_use_acupuncture_alone_not_adjunct_with_same_estimate():
    entry = service.candidate_index()[UUID("da5df635-1cc5-4195-ba41-539a2053e8c5")]
    point = entry.candidate
    assert (entry.pmcid, point.block, point.position) == ("PMC10448023", "tbl0002", 11)
    assert point.preceding_label == "Acupuncture alone vs. pharmacological treatment"
    assert "3 (347)" in point.excerpt and "1 (40)" not in point.excerpt
    assert point.excerpt_sha256 == point.context_sha256 == service.digest(point.excerpt)
