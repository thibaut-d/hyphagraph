"""Replay the catalogue against locally supplied, trusted publisher JATS files."""

import argparse
import hashlib
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from app.schemas.passage import PassageIndexEntry, PassageRecord
from app.services.publication_passages import catalogue


def normalized(element: ET.Element) -> str:
    return " ".join("".join(element.itertext()).split())


def block_text(root: ET.Element, passage: PassageRecord) -> str:
    """One-based paragraph or table body row and cell. No fuzzy matching."""
    kind = "table-wrap" if passage.column else "sec"
    matches = [node for node in root.iter(kind) if node.get("id") == passage.block]
    if len(matches) != 1:
        raise ValueError(f"{passage.doi}: missing or ambiguous block")
    node = matches[0]
    try:
        if passage.column:
            row = node.findall("table/tbody/tr")[passage.position - 1]
            return normalized(list(row)[passage.column - 1])
        return normalized(node.findall("p")[passage.position - 1])
    except IndexError as exc:
        raise ValueError(f"{passage.doi}: invalid coordinates") from exc


def verify(entry: PassageIndexEntry, raw: bytes) -> None:
    passage = entry.passage
    if hashlib.sha256(raw).hexdigest() != passage.document_sha256:
        raise ValueError(f"{passage.doi}: document version changed")
    root = ET.fromstring(raw)
    metadata = root.find("front/article-meta")
    if metadata is None:
        raise ValueError("Missing article metadata")
    ids = metadata.findall("article-id")
    titles = metadata.findall("title-group/article-title")
    if (
        [node.text for node in ids if node.get("pub-id-type") == "doi"] != [passage.doi]
        or len(titles) != 1
        or normalized(titles[0]).rstrip(".") != entry.title.rstrip(".")
    ):
        raise ValueError(f"{passage.doi}: publication identity mismatch")
    for node in ids:
        if (
            node.get("pub-id-type") == "pmid"
            and entry.publication_url != f"https://pubmed.ncbi.nlm.nih.gov/{node.text}/"
        ):
            raise ValueError(f"{passage.doi}: PubMed ID mismatch")
    # Resolve the website's article identity separately from its section fragment.
    target = urlsplit(passage.url)
    pmcids = {node.text for node in ids if node.get("pub-id-type") == "pmcid" and node.text}
    if target.hostname == "pmc.ncbi.nlm.nih.gov":
        if target.path not in {f"/articles/{pmcid}/" for pmcid in pmcids}:
            raise ValueError(f"{passage.doi}: wrong archive link")
    elif f"/{passage.doi}/" not in target.path + "/":
        raise ValueError(f"{passage.doi}: publisher link missing article DOI")
    text = block_text(root, passage)
    if not text.startswith(passage.excerpt, passage.start) or text.count(passage.excerpt) != 1:
        raise ValueError(f"{passage.doi}: excerpt absent, displaced or ambiguous")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("articles", type=Path, nargs="+")
    files = {
        hashlib.sha256(path.read_bytes()).hexdigest(): path for path in parser.parse_args().articles
    }
    for entry in catalogue().values():
        path = files.get(entry.passage.document_sha256)
        if path is None:
            raise ValueError(f"Missing exact XML version for {entry.passage.doi}")
        verify(entry, path.read_bytes())
        print(entry.passage.doi, entry.passage.locator, "OK")


if __name__ == "__main__":
    main()
