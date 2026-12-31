"""Generate the bibliography index separately from the study inclusion tables.

Use the same JATS directory as index_review_tables.py and supply the fourth
Europe PMC document as the second argument. Preserve printed reference numbers.
"""

import hashlib
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from index_review_tables import SOURCES, text


def bibliography(path, pmid, xml, url):
    raw = path.read_bytes()
    doc = ET.fromstring(raw)
    doi = text(doc.find('.//article-id[@pub-id-type="doi"]'))
    if not doi or (doi not in xml and text(doc.find('.//article-id[@pub-id-type="pmid"]')) != pmid):
        raise ValueError(f"{pmid}: wrong document")
    entries = []
    seen = set()
    for ref in doc.findall(".//ref-list/ref"):
        anchor = ref.attrib["id"]
        if anchor in seen:
            raise ValueError(f"{pmid}: duplicate anchor")
        seen.add(anchor)
        label = int(text(ref.find("label")).rstrip("."))
        record = {"ref": label, "anchor": anchor}
        if title := text(ref.find(".//article-title")):
            record["title"] = " ".join(title.split())
        for key in ("surname", "year"):
            if value := text(ref.find(".//" + key)):
                record[key] = value.rstrip(".")
        for key, pattern in (("pmid", r"[1-9]\d+"), ("doi", r"10\.\d{4,9}/\S+")):
            ids = {text(node) for node in ref.findall(f'.//pub-id[@pub-id-type="{key}"]')}
            if len(ids) > 1:
                raise ValueError(f"{pmid}: ambiguous {key} at {label}")
            if ids and re.fullmatch(pattern, value := ids.pop()):
                record[key] = value
        entries.append(record)
    if not entries:
        raise ValueError(f"{pmid}: empty bibliography")
    # Keep the table's printed marker separate when the linked reference
    # actually names a different author. Do not repair the publication.
    table = doc.find(f'.//table-wrap[@id="{url.split("#")[1]}"]')
    if table is None:
        raise ValueError(f"{pmid}: missing study table")
    for row in table.findall(".//tbody/tr"):
        cell = row.find("td")
        if cell is None:
            continue
        cited = cell.find('.//xref[@ref-type="bibr"]')
        if cited is None:
            continue
        for record in entries:
            if (record.get("year") and record.get("surname")
                    and text(cell).startswith(record["surname"])
                    and record["year"] in text(cell)
                    and cited.get("rid") != record["anchor"]
                    and text(cited).isdigit()):
                record["different_marker"] = int(text(cited))
    return dict(pmid=pmid, url=url, doi=doi, sha256=hashlib.sha256(raw).hexdigest(),
                entries=entries)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    data = [bibliography(folder / f"{pmid}.xml", pmid, xml, url)
            for pmid, xml, url, *_ in SOURCES]
    data.append(bibliography(Path(sys.argv[2]), "36011540",
                             "https://www.ebi.ac.uk/europepmc/webservices/rest/PMC9408486/fullTextXML",
                             "https://pmc.ncbi.nlm.nih.gov/articles/PMC9408486/#ijerph-19-09904-t003"))
    for review in data:
        print(review["pmid"], len(review["entries"]))
    target = Path(__file__).resolve().parents[1] / "src/components/research/bibliographies.json"
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
