"""Public AI drafts for documentary reading. No patient or private review inputs."""

from hashlib import sha256
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.services.reuse_guidance import HAS


class Text(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    fr: str = Field(min_length=1)
    en: str = Field(min_length=1)


def wording(fr: str, en: str) -> Text:
    return Text(fr=fr, en=en)


class Source(BaseModel):
    edition: str
    locator: str
    url: str
    document_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    supports: Text | None = None


def guideline(page: int, section: str, supports: Text | None = None) -> Source:
    return Source(
        edition=HAS["edition"],
        locator=f"{section} · p. {page}",
        url=f"{HAS['url'].split('#')[0]}#page={page}",
        document_sha256=HAS["document_sha256"],
        supports=supports,
    )


PATHWAY = Source(
    edition="2024-12",
    locator="Niveau 1 · p. 6",
    url="https://www.has-sante.fr/upload/docs/application/pdf/2023-02/"
    "fiche._parcours_de_sante_dune_personne_presentant_une_douleur_chronique.pdf#page=6",
    document_sha256="e6b3fe4018a8808d16ee5b7ca44b60f376f24b79d8cd4ee5ccab8b0c0143a06b",
)


class Topic(BaseModel):
    topic: str
    context: str
    question: Text
    background_url: str


class Branch(BaseModel):
    id: str
    label: Text
    answer: Text
    sources: list[Source] = Field(min_length=1)
    score: int | None = None
    studies: Topic | None = None
    form_url: str | None = None


class ReferralReplay(BaseModel):
    """Public fields from one recorded extraction. Never include a private receipt."""

    model: str
    output_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    exclusivity_anchor_id: str
    hold: Literal["missing_separate_evidence"]


class Example(BaseModel):
    entry: Literal["diagnosis", "treatment", "referral", "followup"]
    question: Text
    context: Text
    branches: list[Branch] = Field(min_length=1)
    origin: Literal["ai_draft"] = "ai_draft"
    replay: ReferralReplay | None = None

    @computed_field
    @property
    def revision(self) -> str:
        # Bind links to both translations, the actual result and its source edition.
        return sha256(self.model_dump_json(exclude={"revision"}).encode()).hexdigest()


def screening(last: bool | None, key: str, label: Text) -> Branch:
    """Only the sixth fictional answer varies. Never impute a missing answer."""
    answers = (True, True, True, True, False, last)
    score = None if None in answers else answers.count(True)
    if score is None:
        result = wording(
            "Réponse manquante. Cet exercice ne calcule aucun score incomplet.",
            "One answer is missing. This exercise does not score incomplete responses.",
        )
    elif score >= 5:
        result = wording(
            "À partir de 5 réponses positives, la suspicion est forte. Le jugement clinique reste décisif.",
            "Five or more positive answers raise strong suspicion. Clinical judgment remains decisive.",
        )
    else:
        result = wording(
            "Sous le seuil de 5, la fibromyalgie est peu probable. La démarche diagnostique se poursuit.",
            "Below 5, fibromyalgia is unlikely. Diagnostic assessment continues.",
        )
    return Branch(
        id=key, label=label, answer=result, score=score, sources=[guideline(9, "R.6 · Tableau 1")]
    )


def physician_examples() -> list[Example]:
    followup = [
        guideline(13, "R.23", wording("Coordination", "Coordination")),
        guideline(13, "R.25", wording("Rythme des consultations", "Visit timing")),
        guideline(14, "R.27", wording("Critères à comparer", "What to compare")),
    ]
    return [
        Example(
            entry="diagnosis",
            question=wording(
                "Que peut indiquer le score FiRST ?", "What can a FiRST score indicate?"
            ),
            context=wording(
                "Cas fictif en soins primaires. Un adulte décrit des douleurs diffuses depuis plus de trois mois. La HAS propose le FiRST pour aider au dépistage de la fibromyalgie. Le score ne pose pas de diagnostic. Quatre des cinq premières réponses sont positives. Changez la sixième.",
                "Fictional primary care case. An adult reports widespread pain lasting over three months. HAS suggests FiRST to help screen for fibromyalgia. The score cannot establish a diagnosis. Four of the first five answers are positive. Change the sixth.",
            ),
            branches=[
                screening(True, "yes", wording("Oui", "Yes")),
                screening(False, "no", wording("Non", "No")),
                screening(None, "missing", wording("Sans réponse", "Missing")),
            ],
        ),
        Example(
            entry="treatment",
            question=wording(
                "Quelles options discuter pour la fibromyalgie ?",
                "Which options can be discussed for fibromyalgia?",
            ),
            context=wording(
                "Fibromyalgie diagnostiquée chez l’adulte. La stratégie dépend des objectifs de la personne et des effets observés.",
                "An adult has diagnosed fibromyalgia. Goals and observed effects guide the strategy.",
            ),
            branches=[
                Branch(
                    id="activity",
                    label=wording("Première ligne", "First line"),
                    answer=wording(
                        "Parmi les premières options, la HAS associe activité physique, apprentissage de l’autonomie et soutien au maintien dans l’emploi.",
                        "Initial options include physical activity, self-management skills and support to stay in work.",
                    ),
                    sources=[guideline(16, "R.30")],
                ),
                Branch(
                    id="medication",
                    label=wording("Médicaments", "Medication"),
                    answer=wording(
                        "Après mise en œuvre et évaluation des premières interventions, les médicaments peuvent se discuter en deuxième ligne. Le bénéfice attendu est modeste.",
                        "Medication can be discussed as a second line after initial interventions have been tried and assessed. Expected benefits are modest.",
                    ),
                    sources=[guideline(24, "R.61")],
                ),
                Branch(
                    id="acupuncture",
                    label=wording("Acupuncture", "Acupuncture"),
                    answer=wording(
                        "Les résultats sur la douleur sont contradictoires. La HAS ne peut pas recommander l’acupuncture dans cette indication, faute d’études de qualité détaillant les techniques, le rythme et la durée des séances et la formation des intervenants.",
                        "Pain outcomes conflict. HAS cannot recommend acupuncture for this indication because high-quality studies detailing techniques, session frequency and duration, and practitioner training are lacking.",
                    ),
                    sources=[guideline(30, "R.106")],
                    studies=Topic(
                        topic="acupuncture",
                        context="fibromyalgia",
                        question=wording(
                            "Peut-on recommander l’acupuncture dans la fibromyalgie ?",
                            "Can acupuncture be recommended for fibromyalgia?",
                        ),
                        background_url="https://www.has-sante.fr/upload/docs/application/pdf/2025-07/"
                        "fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_argumentaire.pdf#page=172",
                    ),
                ),
            ],
        ),
        Example(
            entry="referral",
            # KW-11, HAS p. 6, first Sol reading. The newer check flags the
            # original field. It does not certify the revised wording.
            replay=ReferralReplay(
                model="gpt-6.2-sol",
                output_sha256="b72eb5cbcf910061b54e8166e8142e01d408f8e6396373d3e96dfebe421afa81",
                exclusivity_anchor_id="kw11:has.pdf:1",
                hold="missing_separate_evidence",
            ),
            question=wording(
                "Quand demander un avis spécialisé ?", "When might specialist advice be sought?"
            ),
            context=wording(
                "Douleur chronique qui résiste à des traitements bien conduits en ville. Selon le type de douleur, le médecin peut solliciter le niveau 2. Comparez les deux possibilités.",
                "Chronic pain persists despite appropriate primary care. Depending on the type of pain, the physician may seek second-level care. Compare the two options.",
            ),
            branches=[
                Branch(
                    id="centre",
                    label=wording("Structure douleur", "Pain service"),
                    form_url="https://www.has-sante.fr/upload/docs/application/pdf/2024-12/"
                    "formulaire_de_demande_pour_un_avis_ou_une_consultation_en_structure_douleur_"
                    "chronique_dun_adulte_presentant_une_douleur_chro.pdf",
                    answer=wording(
                        "Pour la structure douleur chronique de proximité, la HAS prévoit un formulaire de demande d’avis ou de consultation (annexe 3 du guide).",
                        "For the local chronic pain service, HAS specifies a request form for advice or a consultation (guide appendix 3).",
                    ),
                    sources=[PATHWAY],
                ),
                Branch(
                    id="hospital",
                    label=wording("Service hospitalier", "Hospital department"),
                    answer=wording(
                        "Pour un service hospitalier de spécialité adapté au type de douleur, le document prévu est une lettre de liaison.",
                        "For a hospital specialty appropriate to the type of pain, the specified document is a referral letter.",
                    ),
                    sources=[PATHWAY],
                ),
            ],
        ),
        Example(
            entry="followup",
            question=wording("Que réévaluer et quand ?", "What should be reassessed and when?"),
            context=wording(
                "Fibromyalgie de l’adulte. Le généraliste coordonne le suivi. Avec la personne, il réévalue la douleur, les activités, l’humeur et la qualité de vie. Dans ce cas fictif, l’objectif est de reprendre la marche quotidienne.",
                "Adult fibromyalgia. The GP coordinates follow-up and reviews pain, activities, mood and quality of life with the person. The goal in this fictional case is to resume daily walks.",
            ),
            branches=[
                Branch(
                    id="initial",
                    label=wording("Première visite", "First visit"),
                    answer=wording(
                        "La douleur limite encore la marche. La HAS prévoit des consultations rapprochées jusqu’à stabilisation des symptômes, sans fixer de délai pour cette première phase.",
                        "Pain still limits walking. HAS recommends closer follow-up until symptoms stabilise, without specifying an interval for this initial phase.",
                    ),
                    sources=followup,
                ),
                Branch(
                    id="next",
                    label=wording("Deuxième visite", "Second visit"),
                    answer=wording(
                        "Dans cet exemple, la marche a repris et les symptômes sont stabilisés. Si l’évolution reste favorable, la HAS indique un suivi tous les 3 à 6 mois. En cas de traitement médicamenteux, réévaluer le bénéfice ressenti, la tolérance et les effets indésirables.",
                        "In this example, daily walks have resumed and symptoms have stabilised. If progress remains favourable, HAS suggests follow-up every 3 to 6 months. For medication, reassess perceived benefit, tolerability and adverse effects.",
                    ),
                    sources=[
                        *followup,
                        guideline(
                            15,
                            "Stratégie thérapeutique",
                            wording("Bilan des médicaments", "Medication review"),
                        ),
                    ],
                ),
            ],
        ),
    ]
