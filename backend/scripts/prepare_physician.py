"""From backend run python -m scripts.prepare_physician referral HAS.pdf [--generate].

Default is a local input check. --generate requests a bilingual draft from the
configured provider and writes one JSON record to stdout. Never publishes.
"""

import argparse
import asyncio
import json
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter
from pypdf import PdfReader

from app.llm.client import get_llm_provider
from app.services.physician_examples import Example, Text, physician_examples


class Proposal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    answer: Text
    page: int
    quote: str = Field(min_length=12, max_length=150)


def pages_for(card: Example, pdf: bytes) -> dict[int, str]:
    sources = [s for b in card.branches for s in b.sources]
    if {s.document_sha256 for s in sources} != {sha256(pdf).hexdigest()}:
        raise ValueError("Unexpected source edition")
    reader = PdfReader(BytesIO(pdf))
    pages = {int(s.url.split("#page=")[1]) for s in sources}
    return {p: " ".join(reader.pages[p - 1].extract_text().split()) for p in sorted(pages)}


def checked_draft(card: Example, pages: dict[int, str], raw: str) -> Example:
    proposals = TypeAdapter(list[Proposal]).validate_json(raw)
    if [p.id for p in proposals] != [b.id for b in card.branches]:
        raise ValueError("Missing or unexpected option")
    draft = card.model_copy(deep=True)
    # A new generation is independent of the historical referral extraction.
    draft.replay = None
    for branch, proposal in zip(draft.branches, proposals, strict=True):
        if not any(s.url.endswith(f"#page={proposal.page}") for s in branch.sources):
            raise ValueError("Citation outside the selected pages")
        if " ".join(proposal.quote.split()) not in pages[proposal.page]:
            raise ValueError("Unlocated source quote")
        branch.answer = proposal.answer
    return draft


async def prepare(card: Example, pages: dict[int, str]) -> dict:
    prompt = (
        "Draft short bilingual answers for a fictional teaching example. Use only the HAS "
        "pages below. Preserve conditions, uncertainty and alternatives. Never assume "
        "exclusivity, diagnose, advise an individual, change a score or impute missing data. "
        "Keep fictional observations separate from guidance. For each option in order, "
        "supply one short verbatim French anchor from an assigned page. Return only a JSON "
        'array of {"id":"...", "answer":{"fr":"...","en":"..."}, "page":6, '
        '"quote":"12 to 150 characters"}. If unsupported return [].\n'
        + card.model_dump_json()
        + "\n"
        + json.dumps(pages, ensure_ascii=False)
    )
    response = await get_llm_provider().generate(prompt=prompt, max_tokens=2600)
    record = {
        "run": str(uuid4()),
        "model": response.model,
        "prompt_sha256": sha256(prompt.encode()).hexdigest(),
        "base_revision": card.revision,
        "raw": response.content,
    }
    try:
        draft = checked_draft(card, pages, response.content)
    except ValueError as exc:
        return {**record, "held": str(exc)}
    return {**record, "draft": draft.model_dump()}


if __name__ == "__main__":
    cards = {card.entry: card for card in physician_examples()}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("entry", choices=cards)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--generate", action="store_true")
    args = parser.parse_args()
    card = cards[args.entry]
    pages = pages_for(card, args.pdf.read_bytes())
    if not args.generate:
        print(f"Verified {args.entry} pages {list(pages)}. No model call.")
    else:
        result = asyncio.run(prepare(card, pages))
        print(json.dumps(result, ensure_ascii=False))
        if "held" in result:
            raise SystemExit(1)
