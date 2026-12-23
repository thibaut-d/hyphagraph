"""Pinned public calibration material. No unselected pages enter the model prompt."""

from datetime import UTC, datetime
from hashlib import sha256
from pathlib import Path
from xml.etree import ElementTree

from pypdf import PdfReader

from app.schemas.workbench import Anchor, Document, Passage
from app.schemas.workbench_domain import Domain
from app.schemas.workbench_project import Manifest, SelectedPage

# Dataset, locator, page, authority, language, jurisdiction, file digest.
SOURCES = {
    "has.pdf": (
        "https://www.has-sante.fr/upload/docs/application/pdf/2023-02/fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6",
        6,
        "Haute Autorité de santé",
        "fr",
        "France",
        "e6b3fe4018a8808d16ee5b7ca44b60f376f24b79d8cd4ee5ccab8b0c0143a06b",
    ),
    "zhang.xml": (
        "https://pmc.ncbi.nlm.nih.gov/articles/PMC6365227/#f3-jpr-12-527",
        1,
        "Zhang et al. (2019)",
        "en",
        "not applicable",
        "8f05c16258ce7f54dcc3c0952ce5e180fb8b4991e6ab80b348538354813b2af5",
    ),
    "araya.xml": (
        "https://pmc.ncbi.nlm.nih.gov/articles/PMC11334136/#table3-1759720X241271775",
        1,
        "Araya-Quintanilla et al. (2024)",
        "en",
        "not applicable",
        "a3e392948f41afa2edb212b67818dcd850b62f6e811ee5b6b7b790f37f3fec85",
    ),
}
CURRENT = "kw11.2"
LEGACY = "kw11.1"
LIMIT_CENTS = 62
CUTOFF = datetime(2026, 12, 23, tzinfo=UTC)


def _text(element: ElementTree.Element) -> str:
    return " ".join("".join(element.itertext()).split())


def _select(name: str, data: bytes, version: str) -> tuple[str, tuple[str, ...]]:
    if name == "has.pdf":
        from io import BytesIO

        page = PdfReader(BytesIO(data)).pages[5].extract_text()
        text = (
            " ".join(page.replace("-\n", "").split()).replace(" ,", ",").replace("d’ une", "d’une")
        )
        start = text.index("Pour les douleurs rebelles")
        mid = text.index(" : soit", start)
        end = text.index("lettre de liaison.", mid) + len("lettre de liaison.")
        return "Le niveau 1, les soins en ville", (text[start:mid], text[mid + 3 : end])

    # The complete XML digest is verified before parsing. Each JATS excerpt
    # is a single virtual page. No pagination is inferred for the original.
    root = ElementTree.fromstring(data)
    if name == "zhang.xml":
        [paragraph] = [
            _text(p)
            for p in root.findall(".//body//p")
            if _text(p).startswith("The data regarding pain changes")
        ]
        start = paragraph.index("We performed a meta-analysis")
        return "Pain changes, Figure 3A (JATS)", (
            paragraph[start : paragraph.index("(Table 2).", start) + 10],
        )

    table = root.find(".//table-wrap[@id='table3-1759720X241271775']")
    if table is None:
        raise ValueError("table 3 missing")
    rows = [[_text(cell) for cell in row] for row in table.findall(".//tr")[:4]]
    if list(map(len, rows)) != [5, 11, 1, 13]:
        raise ValueError("unexpected spanning headers")
    headers = rows[1] + rows[0][-2:]
    fields = [f"{key} = {value}" for key, value in zip(headers, rows[3], strict=True)]
    caption = table.find("caption")
    if caption is None:
        raise ValueError("table caption missing")
    excerpts = [" | ".join([_text(caption), rows[2][0], *fields])]
    if version == CURRENT:
        [paragraph] = [
            _text(p)
            for p in root.findall(".//body//p")
            if _text(p).startswith("Data from eight randomized clinical trials")
        ]
        marker = "(Figure 2)."
        excerpts.append(paragraph[: paragraph.index(marker) + len(marker)])
    return "Table 3, first outcome (JATS, linearized cells)", tuple(excerpts)


def _domain(guidance: bool, version: str) -> Domain:
    if version not in (CURRENT, LEGACY):
        raise ValueError("unsupported calibration dictionary")
    if guidance:
        names = [
            "physician",
            "refractory_pain",
            "adequate_level_1_care",
            "pain_type",
            "local_pain_service",
            "hospital_specialty_service",
            "liaison_letter",
            "request_form_annex_3",
        ]
        predicates = [
            {
                "id": "h:refer_to_level_2",
                "kind": "recommendation",
                "label": "Consult another service",
                "roles": [{"role": "h:actor", "allowed": ["h:physician"]}],
            },
            {
                "id": "h:associated_document",
                "kind": "step",
                "label": "Supporting document",
                "requires_choice": True,
                "roles": [
                    {
                        "role": "h:document",
                        "allowed": ["h:liaison_letter", "h:request_form_annex_3"],
                    }
                ],
            },
        ]
    else:
        names = [
            "acupuncture",
            "sham",
            "sham_or_placebo",
            "pain",
            "moderate",
            "low",
            "very_low",
            "high",
            "after_treatment",
            "overall",
            "follow_up",
            *(["subgroup", "comparator_not_stated"] if version == CURRENT else []),
        ]
        predicates = [
            {
                "id": "h:mean_difference",
                "kind": "finding",
                "label": "Reported mean difference in pain",
                "roles": [
                    {"role": "h:intervention", "allowed": ["h:acupuncture"]},
                    {
                        "role": "h:comparator",
                        "allowed": [
                            "h:sham",
                            "h:sham_or_placebo",
                            *(["h:comparator_not_stated"] if version == CURRENT else []),
                        ],
                    },
                ],
                "outcomes": [{"concept": "h:pain", "unit": "unit:cm"}],
                "dimensions": [
                    *[
                        {"id": "h:" + axis, "kind": "quantity", "label": axis, "unit": unit}
                        for axis, unit in (
                            ("estimate", "unit:cm"),
                            ("lower95", "unit:cm"),
                            ("upper95", "unit:cm"),
                            ("studies", "unit:count"),
                        )
                    ],
                    {
                        "id": "h:certainty",
                        "kind": "category",
                        "label": "Reported certainty",
                        "allowed": ["h:moderate", "h:low", "h:very_low", "h:high"],
                    },
                    {
                        "id": "h:time",
                        "kind": "category",
                        "label": "Analysis window",
                        "allowed": ["h:after_treatment", "h:overall", "h:follow_up"]
                        if version == LEGACY
                        else ["h:after_treatment", "h:follow_up"],
                    },
                    *(
                        [
                            {
                                "id": "h:aggregation",
                                "kind": "category",
                                "label": "Pooling scope",
                                "allowed": ["h:overall", "h:subgroup"],
                            },
                            {
                                "id": "h:duration",
                                "kind": "quantity",
                                "label": "Reported follow-up duration",
                                "unit": "unit:week",
                            },
                        ]
                        if version == CURRENT
                        else []
                    ),
                ],
            }
        ]
    return Domain.model_validate(
        {
            "id": "domain:kw11_guidance" if guidance else "domain:kw11_findings",
            "version": version,
            "concepts": [{"id": "h:" + n, "label": n.replace("_", " ")} for n in names],
            "predicates": predicates,
        }
    )


def source_manifest(directory: Path, name: str, *, version: str = CURRENT) -> Manifest:
    url, page, issuer, language, country, digest = SOURCES[name]
    data = (directory / name).read_bytes()
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"unverified source {name}")
    section, excerpts = _select(name, data, version)
    text = "\n".join(excerpts)
    doc = Document(
        revision_id="kw11:" + name,
        document_digest=digest,
        language=language,
        issuer=issuer,
        jurisdiction=country,
        representation_id="kw11:normalized.2"
        if name == "araya.xml" and version == CURRENT
        else "kw11:normalized.1",
        normalized_text=text,
        text_digest=sha256(text.encode()).hexdigest(),
    )
    anchors = []
    start = 0
    for i, excerpt in enumerate(excerpts):
        narrative = name == "araya.xml" and i == 1
        anchors.append(
            Anchor(
                id=f"kw11:{name}:{i}",
                document_revision_id=doc.revision_id,
                document_digest=digest,
                representation_id=doc.representation_id,
                text_digest=doc.text_digest,
                page=page,
                section="Pain intensity, paragraph citing Figure 2 (JATS)"
                if narrative
                else section,
                original_locator=url.split("#")[0]
                + "#:~:text=Data%20from%20eight%20randomized%20clinical%20trials"
                if narrative
                else url,
                location=Passage(
                    kind="text", start=start, end=start + len(excerpt), excerpt=excerpt
                ),
            )
        )
        start += len(excerpt) + 1
    guidance = name == "has.pdf"
    question = (
        "Under what conditions may an opinion be sought and what document accompanies each option? "
        "Represent the recommendation and each document step separately. Use not_stated for absent exceptions and grade."
        if guidance
        else "What overall pain result is reported for fibromyalgia? Preserve the comparator, time, study count, "
        "signed estimate and interval, and reported certainty. Use all configured dimensions. "
        "A reduction in pain supports benefit. Do not infer clinical importance."
    )
    if version == CURRENT and not guidance:
        question += (
            " Separate pooling scope (aggregation) from assessment window (time) and"
            " numeric follow-up (duration in weeks). Overall is not a time. Use unresolved"
            " with reason not_stated for absent dimensions, never zero or an inferred duration."
        )
        if name == "araya.xml":
            question += (
                " Report one finding per passage with its own count and anchor."
                " Do not reconcile counts or transfer certainty between passages."
                " Use comparator_not_stated when the excerpt omits the comparator."
            )
    return Manifest(
        question=question,
        cutoff=CUTOFF,
        domain=_domain(guidance, version),
        dictionary_version=version,
        instructions_version=version,
        schema_version="kw.2",
        comparison_version="kw11.1",
        policy_version="kw11.1",
        evidence_scope="kw11:public",
        scoring_unit="assertion",
        spending_limit_cents=LIMIT_CENTS,
        documents=(doc,),
        anchors=tuple(anchors),
        pages=(
            SelectedPage(
                document_revision_id=doc.revision_id,
                page=page,
                visual_ids=(anchors[0].id,) if name == "araya.xml" else (),
            ),
        ),
    )
