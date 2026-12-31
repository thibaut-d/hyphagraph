"""Rebuild the HAS passage fingerprints from the local verified pain guidance bundle."""

import argparse
import hashlib
import json
from pathlib import Path

from pypdf import PdfReader

from app.services.physician_examples import PATHWAY
from app.services.publication_passages import digest
from app.services.reuse_guidance import HAS


def build(directory: Path) -> dict:
    docs = json.loads((directory / "guidance.json").read_text(encoding="utf-8"))["sources"]
    result = {}
    for key, url, edition, expected in (
        ("fm", HAS["url"], HAS["edition"], HAS["document_sha256"]),
        ("par", PATHWAY.url, PATHWAY.edition, PATHWAY.document_sha256),
    ):
        [doc] = [d for d in docs if d["key"] == key]
        pdf = directory / f"{key}.bin"
        if (
            doc["url"] != url.split("#")[0]
            or hashlib.sha256(pdf.read_bytes()).hexdigest() != expected
        ):
            raise ValueError(f"Unexpected HAS edition: {key}")
        reader = PdfReader(pdf)
        pages = {}
        entries = {}
        for item in doc["items"]:
            for field in ("page", "start", "end"):
                item[field] = int(item[field])
            page, start, end = item["page"], item["start"], item["end"]
            if page not in pages:
                pages[page] = " ".join(reader.pages[page - 1].extract_text().split())
            label = item["locator"]
            excerpt = pages[page][start:end]
            if label in entries or excerpt != item["span"] or pages[page].count(excerpt) != 1:
                raise ValueError(f"Ambiguous or displaced passage: {label}")
            # Match the importer's Item.model_dump_json() including field order.
            encoded = json.dumps(item, ensure_ascii=False, separators=(",", ":"))
            identity = hashlib.sha256(encoded.encode()).hexdigest()
            entries[label] = [page, start, digest([identity, item["grade"], excerpt])]
        result[doc["url"]] = dict(key=key, edition=edition, sha256=expected, entries=entries)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    index = build(parser.parse_args().directory)
    path = Path(__file__).resolve().parents[1] / "data" / "has_passages.json"
    path.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
