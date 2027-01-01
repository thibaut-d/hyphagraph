"""Replay the catalogue against locally supplied, trusted publisher JATS or single PubMed XML records."""

import argparse
import hashlib
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from app.schemas.passage import PassageIndexEntry, PassageRecord
from app.services.publication_passages import catalogue


# PMC Results sections, verified against the HTML edition on 2026-12-30.
_PMC8928045 = "3a018332f3bcb9dce23cdeb27070feea628e342bb02cf01f7315e1834e96b283"
_PMC6065119 = "bda1b315f81ba585a9f6eb12cba3515fc95e121d31122e2cbc26fd6636d4240b"
_PMC9282723 = "b4588f3022727b4058e7d11824e7175382a2329cefe6d6b4e7c68a664bac31df"
PMC_SECTION_ANCHORS = {
    (_PMC8928045, "sec19"): ("https://pmc.ncbi.nlm.nih.gov/articles/PMC8928045/#sec19", 19, 1),
    (_PMC8928045, "sec20"): ("https://pmc.ncbi.nlm.nih.gov/articles/PMC8928045/#sec20", 20, 2),
    (_PMC6065119, "sec12"): ("https://pmc.ncbi.nlm.nih.gov/articles/PMC6065119/#sec12", 12, 1),
    (_PMC9282723, "sec17"): ("https://pmc.ncbi.nlm.nih.gov/articles/PMC9282723/#sec17", 17, 4),
}


def normalized(element: ET.Element) -> str:
    return " ".join("".join(element.itertext()).split())


def block_text(root: ET.Element, passage: PassageRecord) -> str:
    """One-based paragraph or table body row and cell. No fuzzy matching."""
    kind = "table-wrap" if passage.column else "sec"
    matches = [node for node in root.iter(kind) if node.get("id") == passage.block]
    if not matches and not passage.column:
        # Some PMC fragments exist only in HTML. Resolve only independently checked
        # coordinates for an exact XML edition, counting abstract sections as well.
        anchor = PMC_SECTION_ANCHORS.get((passage.document_sha256, passage.block))
        if anchor:
            url, ordinal, paragraph = anchor
            sections = list(root.iter("sec"))
            if (
                passage.url == url
                and passage.position == paragraph
                and 1 <= ordinal <= len(sections)
                and sections[ordinal - 1].get("id") is None
                and not any(node.get("id") == passage.block for node in root.iter())
            ):
                matches = [sections[ordinal - 1]]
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


def pubmed_text(root: ET.Element, entry: PassageIndexEntry) -> str:
    """One exact PubMed record, with one-based AbstractText position, label excluded."""
    passage = entry.passage
    articles = root.findall("MedlineCitation/Article")
    pmids = root.findall("MedlineCitation/PMID")
    if len(articles) != 1 or len(pmids) != 1:
        raise ValueError(f"{passage.doi}: ambiguous PubMed article")
    article = articles[0]
    pmid = pmids[0].text
    ids = root.findall("PubmedData/ArticleIdList/ArticleId")
    titles = article.findall("ArticleTitle")
    years = article.findall("Journal/JournalIssue/PubDate/Year")
    if (
        not pmid
        or not pmid.isascii()
        or not pmid.isdecimal()
        or [n.text for n in ids if n.get("IdType") == "pubmed"] != [pmid]
        or [n.text for n in ids if n.get("IdType") == "doi"] != [passage.doi]
        # Older records carry the DOI in ArticleIdList only, checked above.
        or [n.text for n in article.findall("ELocationID[@EIdType='doi']")]
        not in ([], [passage.doi])
        or len(titles) != 1
        or normalized(titles[0]) != " ".join(entry.title.split())
        or [n.text for n in years] != [str(entry.year)]
        or entry.publication_url != f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
    ):
        raise ValueError(f"{passage.doi}: PubMed publication identity mismatch")
    if (
        passage.url != entry.publication_url + "#abstract"
        or passage.block != "abstract"
        or passage.column is not None
        or len(article.findall("Abstract")) != 1
    ):
        raise ValueError(f"{passage.doi}: wrong PubMed abstract locator")
    blocks = article.findall("Abstract/AbstractText")
    if not 1 <= passage.position <= len(blocks):
        raise ValueError(f"{passage.doi}: invalid abstract coordinates")
    return normalized(blocks[passage.position - 1])


def jats_text(root: ET.Element, entry: PassageIndexEntry) -> str:
    passage = entry.passage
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
    return block_text(root, passage)


def verify(entry: PassageIndexEntry, raw: bytes) -> None:
    passage = entry.passage
    if hashlib.sha256(raw).hexdigest() != passage.document_sha256:
        raise ValueError(f"{passage.doi}: document version changed")
    root = ET.fromstring(raw)
    if root.tag == "PubmedArticle":
        text = pubmed_text(root, entry)
    else:
        text = jats_text(root, entry)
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
