"""Single-call Responses API adapter for the explicitly enabled KW-11 experiment."""

import json
from datetime import date
from uuid import UUID

import httpx

from app.schemas.workbench_extraction import Request, Response, Settings, Tariff, Usage

# Standard, short-context pricing in 0.001 USD per million tokens.
RATES = {
    "gpt-6.2-sol": (2000, 10000, 100),
    "gpt-6.1-terra": (1000, 5000, 50),
    "gpt-6.3-astra": (8000, 40000, 400),
}
PRICE_DATE = date(2026, 12, 22)
ENDPOINT = "https://api.openai.com/v1/responses"
COUNT_LIMIT = 12_000


def settings(model: str) -> Settings:
    incoming, outgoing, cached = RATES[model]
    return Settings(
        model="openai:" + model,
        input_limit=36_000,
        output_limit=4_000,
        temperature=None,
        tariff=Tariff(
            version=f"openai:standard.{PRICE_DATE.isoformat()}",
            effective=PRICE_DATE,
            currency="USD",
            input_rate=incoming,
            output_rate=outgoing,
            cached_input_rate=cached,
        ),
    )


class PublicPassages:
    """Only call with prompts pre-approved by the isolated calibration runner."""

    def __init__(self, client: httpx.AsyncClient, key: str, approved: frozenset[str]):
        if not key.strip():
            raise ValueError("OPENAI_API_KEY missing")
        self.client = client
        self._key = key
        self.approved = approved

    async def generate(self, request: Request, attempt_id: UUID) -> Response:
        from hashlib import sha256

        model = request.settings.model.removeprefix("openai:")
        if (
            request.prompt_digest not in self.approved
            or sha256(request.prompt.encode()).hexdigest() != request.prompt_digest
            or request.settings != settings(model)
        ):
            raise ValueError("unapproved request")
        headers = {"Authorization": "Bearer " + self._key}
        payload = {"model": model, "input": request.prompt}
        counted = await self.client.post(
            ENDPOINT + "/input_tokens", headers=headers, json=payload, follow_redirects=False
        )
        counted.raise_for_status()
        count = counted.json()["input_tokens"]
        if type(count) is not int or not 0 < count <= COUNT_LIMIT:
            raise ValueError("unverified or excessive input")
        result = await self.client.post(
            ENDPOINT,
            headers={**headers, "X-Client-Request-Id": str(attempt_id)},
            json={
                **payload,
                "store": False,
                "service_tier": "default",
                "max_output_tokens": request.settings.output_limit,
            },
            follow_redirects=False,
        )
        result.raise_for_status()
        body = result.json()
        info = body["usage"]
        usage = Usage(
            input_tokens=info["input_tokens"],
            output_tokens=info["output_tokens"],
            cached_input_tokens=info["input_tokens_details"]["cached_tokens"],
            provider_model=body["model"],
            provider_response_id=body.get("id"),
        )
        actual = body["model"]
        if (actual != model and not actual.startswith(model + "-20")) or body.get(
            "service_tier"
        ) != "default":
            raise ValueError("unexpected model or billing tier")
        # A refusal, incomplete response or count mismatch must never become a valid draft.
        contents = [
            c
            for item in body.get("output", [])
            if item["type"] == "message"
            for c in item["content"]
        ]
        if (
            body.get("status") != "completed"
            or len(contents) != 1
            or contents[0]["type"] != "output_text"
            or usage.input_tokens != count
        ):
            return Response(raw=json.dumps({"unusable_response": body}), usage=usage)
        return Response(raw=contents[0]["text"], usage=usage)
