"""
Ask the assistant API the twelve reference questions and compare it with the site.

    python scripts/check_agent_questions.py https://algiagraph.com

Checks the recognised concepts, the size of every answer, the links, and that each number
equals the one of /api/inferences/entity. Exits with 1 when anything differs.
"""
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

QUESTIONS = Path(__file__).parent.parent / "data" / "agent_questions.json"
MAX_BYTES = 24_576
SAME = ("score", "confidence", "disagreement", "supporting_count", "contradicting_count", "neutral_count", "source_count")


def read(url: str, method: str = "GET") -> bytes:
    with urlopen(Request(url, method=method, headers={"User-Agent": "algiagraph-check"}), timeout=120) as answer:
        return answer.read()


def check(base: str, expected: dict) -> tuple[float, list[str]]:
    lang, problems = expected.get("lang", "fr"), []

    def local(url: str) -> str:
        return base + "/api/" + url.split("/api/", 1)[1]

    def ask(fmt: str) -> tuple[bytes, float]:
        start = time.monotonic()
        body = read(f"{base}/api/agent/dossier?" + urlencode({"q": expected["q"], "lang": lang, "format": fmt}))
        if len(body) > MAX_BYTES:
            problems.append(f"{fmt}: {len(body)} bytes")
        return body, time.monotonic() - start

    body, seconds = ask("json")
    dossier = json.loads(body)
    text = ask("md")[0].decode()
    found = dossier["recognition"]
    slugs = [c["slug"] for c in found["concepts"]]
    if sorted(slugs) != sorted(expected["concepts"]):
        problems.append(f"concepts {slugs}")
    ambiguous = {t["matched"]: len(t["candidates"]) for t in found["ambiguous"]}
    if ambiguous != expected.get("ambiguous", {}):
        problems.append(f"ambiguous {ambiguous}")
    if missing := set(expected.get("ignored", [])) - set(found["ignored"]):
        problems.append(f"not reported as unused: {missing}")
    if dossier["claims_total"] < expected.get("min_claims", 0):
        problems.append(f"{dossier['claims_total']} claims")
    if expected.get("several_pages") and not dossier["next_url"]:
        problems.append("one page only")
    disputed = {c["claim_id"] for c in dossier["claims"] if c["disputed"]}
    if missing := set(expected.get("disputed_claims", [])) - disputed:
        problems.append(f"disputed claim absent from the first page: {missing}")
    if "aucune étude" in text.lower():
        problems.append("states that no study exists")
    for claim in dossier["claims"]:
        slug = claim["api_url"].split("/claims/")[1].split("/")[0]
        shown = {key: claim[key] for key in SAME}
        if shown != site_numbers(base, slug).get(claim["claim_id"]):
            problems.append(f"numbers of {claim['claim_id']} differ from the site")
    links = [c["api_url"] for c in dossier["claims"][:2] + dossier["elsewhere"][:1] + dossier["rollups"][:1]]
    links += [dossier["next_url"]] if dossier["next_url"] else []
    for url in links:
        answer = read(local(url))
        if len(answer) > MAX_BYTES:
            problems.append(f"{url}: {len(answer)} bytes")
        if "/claims/" in url and (sources := json.loads(answer)["sources"]):
            study = read(local(sources[0]["api_url"]))
            if len(study) > MAX_BYTES:
                problems.append(f"{sources[0]['api_url']}: {len(study)} bytes")
    return seconds, problems


@lru_cache
def site_numbers(base: str, slug: str) -> dict[str, dict]:
    reading = json.loads(read(f"{base}/api/inferences/entity/{slug}"))
    return {c["claim_id"]: {key: c[key] for key in SAME} for c in reading["claim_inferences"]}


def main() -> int:
    base = sys.argv[1].rstrip("/")
    questions = json.loads(QUESTIONS.read_text(encoding="utf-8"))
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda q: check(base, q), questions))
    failed = 0
    for question, (seconds, problems) in zip(questions, results):
        failed += bool(problems)
        print(f"{'FAIL' if problems else 'ok  '} {seconds:5.1f} s  {question['q']}")
        for problem in problems:
            print(f"       {problem}")
    print(f"{len(questions) - failed} of {len(questions)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
