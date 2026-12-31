"""Anonymous pilot contract and boundaries of the fictional exercise."""

import json
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.llm.base import LLMResponse
from app.main import app
from app.services.physician_examples import physician_examples
from scripts import prepare_physician


def test_public_examples_are_read_only_and_sourced():
    client = TestClient(app)
    response = client.get("/api/physician/examples")
    assert response.status_code == 200
    cards = response.json()
    assert [card["entry"] for card in cards] == ["diagnosis", "treatment", "referral", "followup"]
    for card in cards:
        assert set(card) == {
            "entry",
            "question",
            "context",
            "branches",
            "revision",
            "origin",
            "replay",
        }
        assert (card["replay"] is not None) == (card["entry"] == "referral")
        assert card["origin"] == "ai_draft"
        assert len(card["revision"]) == 64
        assert len(set(b["id"] for b in card["branches"])) == len(card["branches"])
        for branch in card["branches"]:
            assert branch["sources"]
            for source in branch["sources"]:
                assert source["url"].startswith("https://www.has-sante.fr/")
                assert source["url"].endswith("#page=" + source["locator"].split()[-1])
    assert client.post("/api/physician/examples", json={}).status_code == 405


def test_screening_is_only_a_fictional_threshold_exercise():
    yes, no, missing = physician_examples()[0].branches
    assert (yes.score, no.score, missing.score) == (5, 4, None)
    assert "suspicion" in yes.answer.fr
    assert "peu probable" in no.answer.fr
    assert "missing" in missing.answer.en


def test_treatment_and_followup_sources_distinguish_timing_from_criteria():
    _, treatment, _, followup = physician_examples()
    assert [b.sources[0].locator for b in treatment.branches] == [
        "R.30 · p. 16",
        "R.61 · p. 24",
        "R.106 · p. 30",
    ]
    assert treatment.branches[2].studies.topic == "acupuncture"
    initial, later = followup.branches
    assert "sans fixer" in initial.answer.fr and "3 à 6 mois" not in initial.answer.fr
    assert "3 à 6 mois" in later.answer.fr and "3 to 6 months" in later.answer.en
    assert initial.sources == later.sources[:3]
    assert [s.locator for s in later.sources] == [
        "R.23 · p. 13",
        "R.25 · p. 13",
        "R.27 · p. 14",
        "Stratégie thérapeutique · p. 15",
    ]
    assert all(s.supports.fr and s.supports.en for s in later.sources)


def test_referral_documents_and_revision_binding():
    example = physician_examples()[2]
    centre, hospital = example.branches
    assert "formulaire" in centre.answer.fr
    assert "lettre de liaison" in hospital.answer.fr
    assert centre.form_url.endswith(".pdf") and hospital.form_url is None
    assert centre.sources == hospital.sources
    assert centre.sources[0].locator.endswith("p. 6")
    before = example.revision
    assert example.replay.hold == "missing_separate_evidence"
    assert set(example.replay.model_dump()) == {
        "model",
        "output_sha256",
        "exclusivity_anchor_id",
        "hold",
    }
    assert example.model_copy(update={"replay": None}).revision != before
    hospital.answer.en += " Changed."
    assert before != example.revision
    assert before == physician_examples()[2].revision


async def test_preparation_preserves_sources_and_holds_invalid_ai_outputs(monkeypatch):
    card = physician_examples()[2]
    with pytest.raises(ValueError, match="edition"):
        prepare_physician.pages_for(card, b"wrong PDF")
    pages = {6: "formulaire de demande et lettre de liaison"}
    proposals = [
        {"id": branch.id, "answer": {"fr": "Proposition", "en": "Draft"}, "page": 6, "quote": quote}
        for branch, quote in zip(
            card.branches, ["formulaire de demande", "lettre de liaison"], strict=True
        )
    ]
    llm = AsyncMock()
    monkeypatch.setattr(prepare_physician, "get_llm_provider", lambda: llm)
    for data in [
        proposals,
        proposals[:1],
        [proposals[0], {**proposals[1], "page": 7}],
        [proposals[0], {**proposals[1], "quote": "unsupported wording"}],
    ]:
        raw = json.dumps(data)
        llm.generate.return_value = LLMResponse(content=raw, model="test", usage={})
        record = await prepare_physician.prepare(card, pages)
        assert record["raw"] == raw and record["model"] == "test"
        assert record["base_revision"] == physician_examples()[2].revision
        if data == proposals:
            for citation, branch in zip(record["citations"], card.branches, strict=True):
                assert citation["id"] == branch.id
                assert citation["document_sha256"] == branch.sources[0].document_sha256
                assert citation["url"] == branch.sources[0].url
                assert (
                    pages[citation["page"]][citation["start"] : citation["end"]]
                    == citation["quote"]
                )
            assert record["draft"]["replay"] is None
            assert record["draft"]["revision"] != record["base_revision"]
            assert (
                record["draft"]["branches"][0]["sources"]
                == card.branches[0].model_dump()["sources"]
            )
        else:
            assert "held" in record and "draft" not in record and "citations" not in record
    llm.generate.return_value = LLMResponse(content=json.dumps(proposals), model="test", usage={})
    for invalid in [{}, {6: pages[6] + " et lettre de liaison"}]:
        record = await prepare_physician.prepare(card, invalid)
        assert "held" in record and "citations" not in record
