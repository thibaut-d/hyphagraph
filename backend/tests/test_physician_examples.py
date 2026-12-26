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
        assert set(card) == {"entry", "question", "context", "branches", "revision", "origin"}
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


def test_referral_documents_and_revision_binding():
    example = physician_examples()[2]
    centre, hospital = example.branches
    assert "formulaire" in centre.answer.fr
    assert "lettre de liaison" in hospital.answer.fr
    assert centre.form_url.endswith(".pdf") and hospital.form_url is None
    assert centre.sources == hospital.sources
    assert centre.sources[0].locator.endswith("p. 6")
    before = example.revision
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
            assert record["draft"]["revision"] != record["base_revision"]
            assert (
                record["draft"]["branches"][0]["sources"]
                == card.branches[0].model_dump()["sources"]
            )
        else:
            assert "held" in record and "draft" not in record
