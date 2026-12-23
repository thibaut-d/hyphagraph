"""Rebuild the inclusion index from the three open-access JATS files below.

Run with Python 3.10+ and a directory containing <PMID>.xml for each entry.
Only table 1 citation links count. Never infer inclusion from the bibliography.
This index concerns entire reviews, not individual outcome analyses.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

# PMID, source XML, table link, expected first-column citations, continuation rows.
SOURCES = [
    ("42620831", "https://www.frontiersin.org/journals/neurology/articles/10.3389/fneur.2026.1869198/xml",
     "https://www.frontiersin.org/journals/neurology/articles/10.3389/fneur.2026.1869198/full#tab1", 26, []),
    ("41625751", "https://www.frontiersin.org/journals/medicine/articles/10.3389/fmed.2025.1710642/xml",
     "https://www.frontiersin.org/journals/medicine/articles/10.3389/fmed.2025.1710642/full#T1", 17, []),
    ("41919066", "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC13033417/fullTextXML",
     "https://pmc.ncbi.nlm.nih.gov/articles/PMC13033417/#t0001", 17, [10]),  # Dias, second arm
]


def text(element):
    return "".join(element.itertext()).strip() if element is not None else ""


def extract(path, pmid, xml, url, expected, continuations):
    doc = ET.parse(path / f"{pmid}.xml")
    doi = text(doc.find('.//article-id[@pub-id-type="doi"]'))
    if not doi or (doi not in xml and text(doc.find('.//article-id[@pub-id-type="pmid"]')) != pmid):
        raise ValueError(f"{pmid}: unexpected document")
    table = doc.find(".//table-wrap")
    if table is None or table.get("id") != url.split("#")[1]:
        raise ValueError(f"{pmid}: check inclusion table")
    rows = table.findall(".//tbody/tr")
    if len(rows) != expected + len(continuations):
        raise ValueError(f"{pmid}: table changed")
    reports = {}
    for number, row in enumerate(rows, 1):
        cell = row.find("td")
        if number in continuations and not text(cell):
            continue
        link, = cell.findall('.//xref[@ref-type="bibr"]')
        ref, = doc.findall(f'.//ref[@id="{link.attrib["rid"]}"]')
        label = int(text(link))
        if text(ref.find("label")).rstrip(".") != str(label):
            raise ValueError(f"{pmid}: inconsistent reference {label}")
        if label in reports:
            reports[label]["rows"].append(number)
            continue
        entry = {"ref": label, "rows": [number]}
        for key in ("surname", "year", "source", "volume", "fpage"):
            if value := text(ref.find(".//" + key)):
                entry[key] = value.rstrip(".")
        # Ye reference 25 has untagged pagination following the year.
        if "volume" not in entry and (pages := re.search(r"\)\s+(\d+):(\d+)", text(ref))):
            entry.update(volume=pages[1], fpage=pages[2])
        for kind in ("pmid", "doi"):
            if value := text(ref.find(f'.//pub-id[@pub-id-type="{kind}"]')):
                entry[kind] = value
        reports[label] = entry
    if sum(len(r["rows"]) for r in reports.values()) != expected:
        raise ValueError(f"{pmid}: check continuation rows")
    return {"pmid": pmid, "url": url, "reports": list(reports.values())}


if __name__ == "__main__":
    data = [extract(Path(sys.argv[1]), *source) for source in SOURCES]
    target = Path(__file__).resolve().parents[1] / "src/components/research/reviewTables.json"
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
