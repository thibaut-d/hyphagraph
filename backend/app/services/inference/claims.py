"""
Claim-level inference: the unit of aggregation is a claim, not an (entity, role) pair.

A claim is "relation kind + the entities in the roles that kind requires + the
disease context + the comparator type", e.g. treats(agent=ssris, target=pain,
condition=fibromyalgia) vs placebo. Comparator types: placebo (inactive control),
active (another treatment), unspecified: "better than placebo" and "no better than
exercise" are different questions and are never averaged together.
Every relation asserting the same claim, from any source, contributes to one score:

    contribution c = +1 supports, -1 contradicts, 0 neutral (null finding)
    weight       w = source trust × relation confidence   (findings only)
    repeated identical findings of one source count once (strongest weight)
    score          = Σ w·c / Σ w        ∈ [-1, 1]   over source votes
    confidence     = 1 - exp(-Σ w)
    disagreement   = 1 - |Σ w·c| / Σ w·|c|

Background, methodology and hypothesis statements stay attached to the claim as
context but weigh 0: an introduction sentence is not evidence. The comparator
entities (control_group) are reported; only their type is part of the key. When a
treatment finding has no control_group entity, the comparator written as free text at
extraction (scope "comparator", e.g. "usual care") sets the type instead. "Baseline" or
"none" is not another treatment: the type stays unspecified.

A finding that only reports a change inside one group ("the X group improved after
treatment"), or whose recorded comparator is the patients' own baseline, does not compare
X with its control: it counts at half weight (WITHIN_GROUP_FACTOR) and is flagged.
"""
from __future__ import annotations

import hashlib
import re
from collections import OrderedDict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, cast
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.schemas import get_missing_required_relation_roles
from app.models.source_revision import SourceRevision
from app.schemas.inference import ClaimInference, ClaimParticipant, ClaimQualifier
from app.schemas.relation import RelationRead

from .math import compute_confidence, compute_disagreement, normalize_direction

if TYPE_CHECKING:
    from .review_overlap import Designs, VoteSelection

DEFAULT_SOURCE_TRUST = 0.5
DEFAULT_RELATION_CONFIDENCE = 0.5
CONTEXT_KEY_ROLES = ("condition",)
COMPARATOR_ROLES = ("control_group",)
_CONTRIBUTION = {"supports": 1.0, "contradicts": -1.0, "neutral": 0.0}


# Roles that qualify a claim without changing what is claimed.
QUALIFIER_ROLES = {
    "population", "control_group", "study_group", "dosage", "duration", "frequency",
    "severity", "location", "effect_size",
}


# Subgroup qualifiers written when a compound entity is split into its head
# ("abdominal-pain" -> pain + location abdominal; TODO-graph-consolidation.md).
# Stored as flat scope keys "subgroup.<role>.<qualifier>". On a key role they are part
# of the claim identity, so split findings are never pooled silently with the head's;
# readings of the head add them up with a breakdown. Free-text scope written at
# extraction (timeframe "3 months", outcome_measure...) stays out of the identity.
SUBGROUP_SCOPE_PREFIX = "subgroup."


def subgroup_scope_key(role_type: str, qualifier: str) -> str:
    return f"{SUBGROUP_SCOPE_PREFIX}{role_type}.{qualifier}"


def subgroup_qualifiers(relation: RelationRead) -> list[tuple[str, str, str]]:
    """(role, qualifier, value) triples from the relation's scope, normalised."""
    out = []
    for key, value in (relation.scope or {}).items():
        if not key.startswith(SUBGROUP_SCOPE_PREFIX) or value in (None, ""):
            continue
        role_type, _, qualifier = key[len(SUBGROUP_SCOPE_PREFIX):].partition(".")
        if role_type and qualifier:
            out.append((role_type, qualifier, str(value).strip().lower()))
    return sorted(out)


# Inactive controls: comparing against them asks "does it work?", not "is it better than X?".
_PLACEBO_LIKE_RE = re.compile(
    r"(^|-)(placebo|sham|vehicle|dummy|no-treatment|no-intervention|untreated|wait-?list|waiting-list)(-|$)"
)


# Free-text comparators are read for treatment kinds only: "vs healthy controls" in an
# association is a reference group, not another treatment.
TEXT_COMPARATOR_KINDS = {"treats", "prevents", "decreases_risk"}
_TEXT_SPLIT_RE = re.compile(r",|;|/|\bor\b|\band\b|\bvs\.?(?=\s)|\bversus\b", re.I)
# Words that say "a control" without saying which: "the control", "other groups".
_VAGUE_COMPARATOR_RE = re.compile(
    r"^(the\s*)?((all|other|any)\s*)?(types?\s+of\s*)?"
    r"(controls?|control\s+(groups?|arms?|conditions?)|groups?|arms?|alternatives|comparators?|interventions|treatments|others)?$",
    re.I,
)
_CONTROL_SUFFIX_RE = re.compile(r"\s*\b(control\s+)?(groups?|arms?)$|\s*\bcontrols?$", re.I)


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def _specific_comparator_parts(text: str) -> list[str]:
    """Parts of a free-text comparator that name something ("usual care", "placebo"),
    vague parts ("the control", "other groups") left out."""
    parts = []
    for part in _TEXT_SPLIT_RE.split(text):
        bare = re.sub(r"\([^)]*\)", " ", part).strip(" .")
        bare = _CONTROL_SUFFIX_RE.sub("", bare).strip(" .")
        if bare and not _VAGUE_COMPARATOR_RE.match(bare):
            parts.append(part.strip(" ."))
    return parts


# "None (single-arm ...)": the text says that there is no comparator.
_NO_COMPARATOR_RE = re.compile(r"^none\b", re.I)
# The same patients before the treatment ("baseline", "pre-treatment values", "same patients
# before surgery"). Anchored at the start: "GnRH agonist pretreatment before IVF", "saline
# before incision" and "No pretreatment" name another treatment and must not match.
_OWN_STATE_LEAD_RE = re.compile(
    r"the|their|its|each|own|same|just|at|in|of|recalled|patients?'?|participants?|subjects?|women|men|children"
    r"|state|values?|scores?|levels?|period|\d+(-minute)?|minutes?|hours?|days?|weeks?|months?|years?"
    r"|(within|pre)-?\w+|\w+'s",
    re.I,
)
_BASELINE_OR_BEFORE_RE = re.compile(r"(baseline|before)\b", re.I)
_PRE_VALUES_RE = re.compile(
    r"""pre-?\s?(treatment|operative|drug|intervention|session|training)\s+(values?|scores?|levels?|period|state)\b
    |pre-?\s?(treatment|operative)\s.*\b(in|of)\s+the\s+same\s+(patients|participants|women|subjects)\b
    |their\s+own\s+pre-?\s?operative\s+(values|levels)\b
    |initial\s+assessment\b""",
    re.I | re.X,
)


def _starts_with_own_state(bare: str) -> bool:
    """"baseline" or "before ..." reached through words about the same patients only. Read
    word by word: one pattern for the whole phrase backtracks exponentially."""
    after_own = False
    for word in re.split(r"[\s,]+", bare):
        if _BASELINE_OR_BEFORE_RE.match(word):
            return True
        if not (after_own or _OWN_STATE_LEAD_RE.fullmatch(word)):
            break
        after_own = word.lower() == "own"  # "own knowledge before the back school"
    return bool(_PRE_VALUES_RE.match(bare))


# Said in brackets or after "None": the change is inside one group.
_WITHIN_GROUP_HINT_RE = re.compile(
    r"\bbaseline\b|\bwithin[- ](?:the\s+)?(?:arm|group|same|intervention)|\bpre-?\s?(?:(?:vs\.?|to|and)\s+)?-?post\b"
    r"|\bbefore\s+(?:vs\.?|versus|and)\s+after\b",
    re.I,
)
# "pre-treatment values or control diet": a real comparator is also named.
_JOINED_COMPARATOR_RE = re.compile(r"\s(?:and|or|plus|vs\.?|versus|between)\s", re.I)


def _own_state_or_none(text: str) -> str | None:
    """"own_state" when the comparator is the same patients before treatment, "none" when
    the text says that there is no comparator, None when it names something else.
    Mixed or unclear wordings give None and keep the general reading."""
    bare = re.sub(r"\([^)]*\)", " ", text).strip(" .")
    if _NO_COMPARATOR_RE.match(bare):
        return "own_state" if _WITHIN_GROUP_HINT_RE.search(text) else "none"
    if _JOINED_COMPARATOR_RE.search(bare):
        return None
    if _starts_with_own_state(bare):
        return "own_state"
    # "Pre-treatment" alone could be a drug given first: the brackets must say otherwise.
    if re.fullmatch(r"pre-?\s?treatment", bare, re.I) and _WITHIN_GROUP_HINT_RE.search(text):
        return "own_state"
    return None


# Adverse effects: a written comparator is read only when it is clearly an inactive control
# or clearly another treatment. Other wordings ("wild-type mice") can be a reference group.
STRICT_TEXT_KINDS = {"causes"}
_PLACEBO_FIRST_RE = re.compile(
    r"(?:(?:matched|matching|inert|inactive)\s+)?"
    r"(?:placebo|sham|vehicle|untreated|no\s+(?:treatment|intervention)|wait(?:ing)?[- ]?list)\b",
    re.I,
)
# "Placebo plus trazodone", "Placebo (sulfasalazine in 1 trial)", "active placebo".
_ADDED_TREATMENT_RE = re.compile(r"\bplus\b|\bactive\b|\bin\s+\d+\s+(?:trials?|studies|study|rcts?)\b", re.I)


def _is_placebo_only(text: str) -> bool:
    if _ADDED_TREATMENT_RE.search(text):
        return False
    parts = _specific_comparator_parts(re.sub(r"\([^)]*\)", " ", text))
    return bool(parts) and all(_PLACEBO_FIRST_RE.match(part) for part in parts)


# Drug names by their international stems, then names met in the collection. A name that is
# missing here leaves the comparator unspecified; it never gives a wrong category.
_DRUG_NAME_RE = re.compile(
    r"""\b(?:gnrh[- ]?antagonist|gnrh[- ]?agonist|gonadotropin-releasing[- ]hormone[- ]analogue
    |(?!cocaine)[a-z]*(?:mab|cept|tinib|triptan|gepant|relin|profen|oxicam|coxib|fentanil|fentanyl|caine|azepam|azolam
        |triptyline|oxetine|gabalin|setron|medetomidine|trexate|prazole)
    |danazol|leuprolin|leuprolide|gestrinone|dienogest|mifepristone|letrozole|cabergoline|morphine|hydromorphone|codeine
    |tramadol|methadone|buprenorphine|oxycodone|dipyrone|paracetamol|acetaminophen|naproxen|celecoxib|diclofenac
    |ketorolac|ketamine|topiramate|valproate|baclofen|prochlorperazine|dronabinol|nabilone|cannabidiol|sulfasalazine
    |leflunomide|teriflunomide|mitoxantrone|paclitaxel|cyclophosphamide|mebeverine|alverine|simethicone|otilonium
    |pinaverium|trimebutine|hyoscine|linaclotide|plecanatide|xylazine|romifidine|detomidine|stiripentol|fenfluramine
    |hyaluronic[- ]acid|etonogestrel|levonorgestrel)\b""",
    re.I | re.X,
)
_TREATMENT_CLASS_RE = re.compile(
    r"""^other\s+(?:active\s+)?treatments?$
    |\b(?:nsaids?|dmards?|csdmards?|tnfi|hrt|contraceptives?|contraceptive\s+pills?|progest[oa]gens?|progestogen-only|antidepressants
        |dopaminergics|hifu|cbt|tens|acupuncture|physiotherapy|surgery|laparoscopy|minilaparotomy|resection|excision
        |shaving|osteotomy|arthroplasty|arthrocentesis|ovariectomy|fasciectomy|internal\s+fixation|lumbar\s+interbody\s+fusion)\b
    |\b(?:tnf(?:-α)?|jak)\s+inhibitors?\b|\banti-tnf\s+therap(?:y|ies)\b|\bwestern\s+(?:medicine|medication)\b
    |\b(?:usual|standard|conservative|nonoperative|perioperative)\s+care\b
    |\b(?:conventional|standard|hormonal|pharmacological|cognitive-behaviou?ral)\s+(?:treatments?|therap(?:y|ies)|medication)\b
    |\bmultidisciplinary\s+rehabilitation\b""",
    re.I | re.X,
)
# Subjects, a state, the absence of something or an inactive product: not another treatment.
_REFERENCE_GROUP_RE = re.compile(
    r"""\b(?:mice|mouse|rats?|animals?|horses?|sheep|pups|littermates|patients?|participants?|subjects?|skin|tissue
    |controls?|baseline|before|after|pre|values?|thresholds?|without|no|not|non|none|stopped|withdrawal|challenge
    |pre-?treatment|saline|vehicle|diagnostic|doses?|network)\b""",
    re.I | re.X,
)
_INACTIVE_WORD_RE = re.compile(r"\b(?:placebo|sham|simulated|inactive|wait(?:ing)?[- ]?list|attention)\b", re.I)
_COMBINED_AGENT_RE = re.compile(r"(?:^|-)(?:plus|and|with|combinations?)(?:-|$)")
_PER_UNIT_RE = re.compile(r"/\s?(?:kg|m2|h|hour|day|daily|week)\b", re.I)


def _drug_names(text: str) -> set[str]:
    text = re.sub(r"\bgnrh-?a(?:gonists?)?\b", "gnrh agonist", text.replace("GnRH ", "GnRH-"), flags=re.I)
    text = re.sub(r"\b(ant)?agonists\b", r"\1agonist", text, flags=re.I)
    return {re.sub(r"[- ]", " ", m.group().lower()) for m in _DRUG_NAME_RE.finditer(text)}


def _is_other_treatment(text: str, agents: list[str]) -> bool:
    """Every part of the text names a treatment, and not the studied one at another dose or
    by another route ("nafarelin 400 mcg" for nafarelin)."""
    bare = re.sub(r",?\s+not containing [\w -]+$", "", re.sub(r"\([^)]*\)", " ", text).strip(), flags=re.I)
    if _INACTIVE_WORD_RE.search(text) or _REFERENCE_GROUP_RE.search(bare):
        return False
    parts = [p.strip(" .") for p in re.split(r",|;|/|\+|\b(?:or|and|plus|with)\b", _PER_UNIT_RE.sub(" ", bare), flags=re.I)]
    if not all(_drug_names(p) or _TREATMENT_CLASS_RE.search(p) for p in parts):
        return False
    if len(parts) > 1 and re.search(r"\bplus\b|\+", bare):
        return True  # the studied drug with an added one is another regimen
    studied = {name for agent in agents if not _COMBINED_AGENT_RE.search(agent) for name in _drug_names(agent)}
    return not studied & _drug_names(bare)


def _strict_text_category(relation: RelationRead, text: str) -> str | None:
    if _is_placebo_only(text):
        return "placebo"
    agents = [(role.entity_slug or "").lower() for role in relation.roles or [] if role.role_type == "agent"]
    return "active" if _is_other_treatment(text, agents) else None


def _free_text_comparator(relation: RelationRead, kinds: set[str] = TEXT_COMPARATOR_KINDS) -> str | None:
    """The comparator written as free text on a finding of these kinds without a
    control_group entity, whatever it says."""
    if relation.kind not in kinds:
        return None
    if any(role.role_type in COMPARATOR_ROLES for role in relation.roles or []):
        return None
    text = (relation.scope or {}).get("comparator")
    return text.strip() if isinstance(text, str) and text.strip() else None


def comparator_texts(relation: RelationRead) -> list[str]:
    """The free-text comparator of a treatment finding without a control_group entity,
    when it names something to compare with; [] otherwise. The patients' own state before
    treatment is not another treatment. For an adverse effect, only a text that is clearly
    a placebo or clearly another treatment."""
    strict = _free_text_comparator(relation, STRICT_TEXT_KINDS)
    if strict is not None:
        return [strict] if _strict_text_category(relation, strict) else []
    text = _free_text_comparator(relation)
    if text is None or _own_state_or_none(text) or not _specific_comparator_parts(text):
        return []
    return [text]


def comparator_category(relation: RelationRead) -> str:
    """placebo (inactive control) | active (another treatment, incl. usual care) | unspecified."""
    comparators = [
        (role.entity_slug or "").lower()
        for role in relation.roles or []
        if role.role_type in COMPARATOR_ROLES
    ]
    if not comparators and relation.kind in STRICT_TEXT_KINDS:
        texts = comparator_texts(relation)
        return (_strict_text_category(relation, texts[0]) if texts else None) or "unspecified"
    if not comparators:
        comparators = [_slug(p) for text in comparator_texts(relation) for p in _specific_comparator_parts(text)]
    if not comparators:
        return "unspecified"
    if all(_PLACEBO_LIKE_RE.search(slug) for slug in comparators):
        return "placebo"
    return "active"


def key_role_types(kind: str | None, present_roles: set[str]) -> set[str]:
    """Roles that identify a claim: the role groups its kind requires + the disease
    context. Kinds without a role contract (legacy or curated vocabularies) use every
    role present except pure qualifiers."""
    required = {
        role_type
        for role_group in get_missing_required_relation_roles(kind or "", [])
        for role_type in role_group
    }
    if required:
        return required | set(CONTEXT_KEY_ROLES)
    return present_roles - QUALIFIER_ROLES


WITHIN_GROUP_FACTOR = 0.5
_WITHIN_GROUP_RE = re.compile(
    r"""\bwithin[- ](the\s+)?(each\s+|both\s+)?(group|arm)s?\b
    |\bwithin\s+(the|each|both)\s+[\w-]+(\s+[\w-]+)?\s+(group|arm)s?\b
    |\b(from|vs\.?|versus|compared\s+(with|to)|relative\s+to)\s+(the\s+)?(baseline|pre-?treatment|pre-?intervention|before)\b
    |\b(group|arm)s?\s+(showed|improved|had|experienced|reported|demonstrated|exhibited|achieved)\b
    |\bboth\s+(groups|arms)\b
    |\bin\s+the\s+[\w-]+(\s+[\w-]+)?\s+(group|arm)\b
    |\bpre-?(and-?)?post\b|\bbefore\s+and\s+after\b""",
    re.I | re.X,
)
# Any sign of a comparison between groups keeps the finding comparative.
_BETWEEN_GROUP_RE = re.compile(
    r"""\bvs\.?\s+(?!baseline|before|pre)|\bversus\s+(?!baseline|before|pre)
    |\bcompared\s+(with|to)\s+(?!(the\s+)?(baseline|before|pre))
    |\brelative\s+to\s+(?!(the\s+)?(baseline|before|pre))
    |\b(baseline|before)\s+and\s+(placebo|sham|control)
    |\b(placebo|sham|control|usual[- ]care)\s+(group|arm)s?\b
    |\bthan\b|\bbetween[- ]groups?\b|\bsuperior\b|\binferior\b|\bover\s+(placebo|sham|control|usual)
    |\bgroup\s+difference|\bdifferences?\s+between\b|\bmore\b|\bfewer\b|\bgreater\b
    |\bsignificantly\s+(less|better|lower|higher)\b|\bfavou?r(ed|ing|s)?\b""",
    re.I | re.X,
)


def is_within_group(relation: RelationRead) -> bool:
    """The finding reports a change inside one group (before/after), not a comparison
    with the control: "the Ba-Duan-Jin group showed significant improvement in pain".
    A recorded comparator that is the patients' own baseline settles it."""
    comparator = _free_text_comparator(relation)
    if comparator is not None and _own_state_or_none(comparator) == "own_state":
        return True
    text = cast(str, (relation.evidence_context or {}).get("assertion_text") or "")
    return bool(_WITHIN_GROUP_RE.search(text)) and not _BETWEEN_GROUP_RE.search(text)


def statement_kind(relation: RelationRead) -> str:
    """Relations without an extraction context (curated by hand) count as findings."""
    context = relation.evidence_context or {}
    return cast(str, context.get("statement_kind") or "finding")


@dataclass(frozen=True)
class ClaimEvidence:
    """One relation's contribution to a claim."""

    relation: RelationRead
    source_trust: float
    weight: float  # 0 for context statements
    contribution: float  # +1 / 0 / -1
    direction: str
    is_finding: bool
    within_group: bool = False  # change inside one group: half weight (WITHIN_GROUP_FACTOR)


@dataclass
class Claim:
    claim_id: str
    kind: str
    participants: list[ClaimParticipant]
    comparators: list[ClaimParticipant]
    evidence: list[ClaimEvidence]
    comparator_category: str = "unspecified"
    qualifiers: list[ClaimQualifier] = field(default_factory=list)
    # Study design, year and review quality per source (load_source_designs). When set,
    # review overlap applies (review_overlap.py): the reviews are pooled into one weighted
    # vote, primary studies after the most recent review vote on their own.
    designs: Designs | None = None
    comparator_texts: list[str] = field(default_factory=list)  # free-text comparators (no entity)

    def selection(self) -> VoteSelection | None:
        """The sources that vote (review_overlap.VoteSelection), or None without designs."""
        if self.designs is None:
            return None
        from .review_overlap import claim_designs, select_votes, source_votes

        return select_votes(source_votes(self.evidence), claim_designs(self.evidence, self.designs))

    def _set_aside(self, selection: VoteSelection | None) -> set[UUID]:
        if selection is None:
            return set()
        voting = {e.relation.source_id for e in self.evidence if e.is_finding and e.weight > 0}
        return voting - set(selection.counted)

    def source_votes(self) -> list[tuple[float, float]]:
        return self._source_votes(self.selection())

    def _source_votes(self, selection: VoteSelection | None) -> list[tuple[float, float]]:
        """(weight, contribution) votes, with repeated identical findings of one source
        merged.

        A source that states the same result twice (abstract results + conclusion)
        must not count twice: findings of one source with the same direction form one
        vote, weighing as the strongest of them. Different findings of one source
        (e.g. positive in adults, negative in children) keep their own votes, so a
        contradiction inside a study stays visible."""
        votes: dict[tuple[UUID, float], float] = {}
        set_aside = self._set_aside(selection)
        for evidence in self.evidence:
            if not evidence.is_finding or evidence.weight <= 0 or evidence.relation.source_id in set_aside:
                continue
            key = (evidence.relation.source_id, evidence.contribution)
            votes[key] = max(votes.get(key, 0.0), evidence.weight)
        result = [(weight, contribution) for (_, contribution), weight in votes.items()]
        if selection is not None and selection.pool_vote is not None:
            result.append(selection.pool_vote[:2])
        return result

    def effective_weights(self) -> dict[UUID, float]:
        """Weight each relation actually carries in the score: its vote's weight shared
        among the identical findings that make the vote (0 for context statements)."""
        members: dict[tuple[UUID, float], list[ClaimEvidence]] = {}
        selection = self.selection()
        set_aside = self._set_aside(selection)
        for evidence in self.evidence:
            if evidence.is_finding and evidence.weight > 0 and evidence.relation.source_id not in set_aside:
                members.setdefault((evidence.relation.source_id, evidence.contribution), []).append(evidence)
        weights = {evidence.relation.id: 0.0 for evidence in self.evidence}
        for items in members.values():
            share = max(e.weight for e in items) / len(items)
            for evidence in items:
                weights[evidence.relation.id] = share
        for source_id, share in (selection.review_shares() if selection else {}).items():
            items = [e for e in self.evidence if e.is_finding and e.weight > 0 and e.relation.source_id == source_id]
            for evidence in items:
                weights[evidence.relation.id] = share / len(items)
        return weights

    def to_inference(self) -> ClaimInference:
        findings = [e for e in self.evidence if e.is_finding]
        # A selection belongs only to this evaluation. Evidence can change between calls.
        selection = self.selection()
        votes = self._source_votes(selection)
        lead = selection.lead if selection else None
        lead_design = lead_year = None
        if lead and selection and self.designs is not None:
            from .review_overlap import claim_designs

            lead_design, lead_year = claim_designs(self.evidence, self.designs)[lead][:2]
        coverage = sum(weight for weight, _ in votes)
        score = sum(weight * vote for weight, vote in votes) / coverage if coverage > 0 else None
        return ClaimInference(
            claim_id=self.claim_id,
            kind=self.kind,
            participants=self.participants,
            comparators=self.comparators,
            comparator_category=self.comparator_category,
            comparator_texts=self.comparator_texts,
            qualifiers=self.qualifiers,
            score=max(-1.0, min(1.0, score)) if score is not None else None,
            coverage=round(coverage, 4),
            confidence=compute_confidence(coverage),
            disagreement=compute_disagreement(votes),
            finding_count=len(findings),
            context_count=len(self.evidence) - len(findings),
            source_count=len({e.relation.source_id for e in self.evidence}),
            supporting_count=sum(e.direction == "supports" for e in findings),
            contradicting_count=sum(e.direction == "contradicts" for e in findings),
            neutral_count=sum(e.direction == "neutral" for e in findings),
            within_group_count=sum(e.within_group for e in findings),
            relation_ids=[e.relation.id for e in self.evidence],
            counted_studies=len(selection.votes()) if selection else 0,
            review_count=len(selection.reviews) if selection else 0,
            reviews_agreeing=len(selection.reviews_agreeing) if selection else 0,
            reviews_disagreeing=len(selection.reviews_disagreeing) if selection else 0,
            lead_source_id=lead,
            lead_design=lead_design,
            lead_year=lead_year,
            set_aside_agreeing=len(selection.agreeing) if selection else 0,
            set_aside_disagreeing=len(selection.disagreeing) if selection else 0,
            contested=bool(selection and selection.contested),
        )


def _key_roles(relation: RelationRead) -> set[str]:
    return key_role_types(relation.kind, {role.role_type for role in relation.roles or []})


def _claim_identity(relation: RelationRead) -> tuple[str, set[str], str, tuple[object, ...]] | None:
    keys = _key_roles(relation)
    core = sorted(
        (role.role_type, str(role.entity_id))
        for role in relation.roles or []
        if role.role_type in keys
    )
    if not core:
        return None
    category = comparator_category(relation)
    identity: tuple[object, ...] = (relation.kind, tuple(core), category)
    subgroups = tuple(q for q in subgroup_qualifiers(relation) if q[0] in keys)
    if subgroups:  # appended only when present, so existing claim ids do not change
        identity = identity + (subgroups,)
    digest = hashlib.sha1(repr(identity).encode()).hexdigest()[:16]
    return digest, keys, category, subgroups


def claim_evidence(relation: RelationRead, source_trust: dict[UUID, float]) -> ClaimEvidence:
    """Apply the shared direction, confidence and within-group rules to one relation."""
    direction = normalize_direction(relation.direction)
    is_finding = statement_kind(relation) == "finding"
    trust = source_trust.get(relation.source_id, DEFAULT_SOURCE_TRUST)
    confidence = relation.confidence if relation.confidence is not None else DEFAULT_RELATION_CONFIDENCE
    within_group = is_finding and is_within_group(relation)
    weight = trust * confidence * (WITHIN_GROUP_FACTOR if within_group else 1.0) if is_finding else 0.0
    return ClaimEvidence(
        relation=relation,
        source_trust=trust,
        weight=weight,
        contribution=_CONTRIBUTION[direction],
        direction=direction,
        is_finding=is_finding,
        within_group=within_group,
    )


def group_claims(
    relations: list[RelationRead], source_trust: dict[UUID, float], designs: Designs | None = None,
) -> list[Claim]:
    """Group relations by claim, in order of first appearance. designs (source id ->
    (study design, year)) turns on the review-overlap rule."""
    claims: "OrderedDict[str, Claim]" = OrderedDict()
    for relation in relations:
        identity = _claim_identity(relation)
        if identity is None:
            continue
        claim_id, keys, category, subgroups = identity
        claim = claims.get(claim_id)
        if claim is None:
            participants = [
                ClaimParticipant(role_type=r.role_type, entity_id=r.entity_id, entity_slug=r.entity_slug)
                for r in sorted(relation.roles or [], key=lambda r: (r.role_type, str(r.entity_id)))
                if r.role_type in keys
            ]
            claim = claims[claim_id] = Claim(
                claim_id, cast(str, relation.kind), participants, [], [], category,
                [
                    ClaimQualifier(role_type=role, key=qualifier, value=value)
                    for role, qualifier, value in subgroups
                ],
                designs,
            )
        for role in relation.roles or []:
            if role.role_type in COMPARATOR_ROLES and all(c.entity_id != role.entity_id for c in claim.comparators):
                claim.comparators.append(
                    ClaimParticipant(role_type=role.role_type, entity_id=role.entity_id, entity_slug=role.entity_slug)
                )
        for text in comparator_texts(relation):
            if text.lower() not in (t.lower() for t in claim.comparator_texts):
                claim.comparator_texts.append(text)

        claim.evidence.append(claim_evidence(relation, source_trust))
    return list(claims.values())


def compute_claim_inferences(
    relations: list[RelationRead], source_trust: dict[UUID, float], designs: Designs | None = None,
) -> list[ClaimInference]:
    """Claim inferences ordered by evidence weight (most supported claims first)."""
    inferences = [claim.to_inference() for claim in group_claims(relations, source_trust, designs)]
    return sorted(inferences, key=lambda c: (c.coverage, c.finding_count, c.source_count), reverse=True)


async def load_source_trust(db: AsyncSession, source_ids: set[UUID]) -> dict[UUID, float]:
    """Source trust: the curated trust level when set, else the one computed at import."""
    if not source_ids:
        return {}
    rows = await db.execute(
        select(
            SourceRevision.source_id,
            SourceRevision.trust_level,
            SourceRevision.calculated_trust_level,
        ).where(SourceRevision.source_id.in_(source_ids), SourceRevision.is_current.is_(True))
    )
    trust: dict[UUID, float] = {}
    for source_id, curated, calculated in rows.all():
        value = curated if curated is not None else calculated
        if value is not None:
            trust[source_id] = value
    return trust


async def load_source_designs(db: AsyncSession, source_ids: set[UUID]) -> Designs:
    """Source study design (app/utils/study_design.py), publication year and review quality
    (scripts/extract_review_quality.py, None when not read)."""
    if not source_ids:
        return {}
    rows = await db.execute(
        select(SourceRevision.source_id, SourceRevision.source_metadata, SourceRevision.year)
        .where(SourceRevision.source_id.in_(source_ids), SourceRevision.is_current.is_(True))
    )
    return {
        source_id: ((metadata or {}).get("study_design"), year, (metadata or {}).get("review_quality"))
        for source_id, metadata, year in rows.all()
    }
