"""Build a passage bundle outside the repository from the institutional register."""

import argparse
import csv
import hashlib
import json
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup
from pypdf import PdfReader

REGISTER = Path(__file__).resolve().parents[1] / "ingestion" / "pain_guidance"


def read_tsv(name: str) -> list[dict[str, str]]:
    with (REGISTER / name).open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def download(url: str, dest: Path) -> None:
    if not dest.exists():
        # Identify this client to publishers such as NIAMS on the first request.
        request = Request(url, headers={"User-Agent": "HyphaGraph/0.1 (+https://algiagraph.com)"})
        with urlopen(request, timeout=90) as response:
            data = response.read()
        dest.write_bytes(data)


def pages_for(doc: dict, pages: set[int], cache: Path) -> dict[int, str]:
    if doc["format"] == "pdf_transcript":
        # A page-indexed transcription from the publisher's PDF viewer.
        # Never substitute a different extraction when a requested page is absent.
        transcript = cache / (doc["key"] + ".pages.json")
        raw = json.loads(transcript.read_text(encoding="utf-8-sig"))
        if raw["url"] != doc["url"]:
            raise ValueError(f"{doc['key']} transcript URL mismatch")
        return {p: raw["pages"][str(p)] for p in pages}
    if doc["format"] == "abstract":
        root = ET.parse(cache / "articles.xml")
        records = [
            article
            for article in root.findall("PubmedArticle")
            if article.findtext("MedlineCitation/PMID") == doc["pmid"]
        ]
        [record] = records
        if record.findtext('PubmedData/ArticleIdList/ArticleId[@IdType="doi"]') != doc["doi"]:
            raise ValueError(f"{doc['key']} DOI mismatch")
        return {1: " ".join("".join(t.itertext()) for t in record.findall(".//AbstractText"))}

    path = cache / (doc["key"] + ".bin")
    download(doc["url"], path)
    if doc["format"] == "pdf":
        reader = PdfReader(path)
        return {p: reader.pages[p - 1].extract_text() for p in sorted(pages)}
    if doc["format"] == "html":
        return {1: BeautifulSoup(path.read_bytes(), "html.parser").get_text(" ", strip=True)}
    raise ValueError(doc["format"])


def prepare(cache: Path) -> dict:
    cache.mkdir(parents=True, exist_ok=True)
    sources = json.loads((REGISTER / "sources.json").read_text(encoding="utf-8"))
    rows = read_tsv("statements.tsv")
    concepts = read_tsv("concepts.tsv")
    pmids = ",".join(d["pmid"] for d in sources if d["format"] == "abstract")
    download(
        f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id={pmids}&retmode=xml",
        cache / "articles.xml",
    )
    if {r["document"] for r in rows} != {d["key"] for d in sources}:
        raise ValueError("Check register document keys")
    for doc in sources:
        items = [r for r in rows if r["document"] == doc["key"]]
        raw = pages_for(doc, {int(r["page"]) for r in items}, cache)
        pages = {n: " ".join(text.split()) for n, text in raw.items()}
        for r in items:
            r["span"] = pages[int(r["page"])][int(r["start"]) : int(r["end"])]
        spans = "\n".join(r["span"] for r in items)
        if hashlib.sha256(spans.encode()).hexdigest() != doc["sha256"]:
            raise ValueError(f"{doc['key']} passages changed. Verify the edition and locators.")
        doc["items"] = items
    return {"sources": sources, "concepts": concepts}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    args = parser.parse_args()
    bundle = prepare(args.cache)
    (args.cache / "guidance.json").write_text(json.dumps(bundle), encoding="utf-8")
    print(f"Verified {sum(len(d['items']) for d in bundle['sources'])} passages.")
