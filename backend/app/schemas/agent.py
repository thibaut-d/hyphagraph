"""Answers given to AI assistants. One structure for the JSON and the Markdown."""
from datetime import date as Date
from uuid import UUID

from app.schemas.base import Schema
from app.schemas.inference import ClaimParticipant, ClaimQualifier
from app.schemas.source import PublicationNotice


class AgentConcept(Schema):
    entity_id: UUID
    slug: str
    name: str
    matched: str  # the words of the question that named it
    api_url: str = ""
    page_url: str = ""


class AmbiguousTerm(Schema):
    """One name shared by several concepts: the reader chooses, not the server."""
    matched: str
    candidates: list[AgentConcept]


class Recognition(Schema):
    concepts: list[AgentConcept]
    ambiguous: list[AmbiguousTerm]
    ignored: list[str]  # meaningful words of the question that name nothing here


class ConceptsRead(Recognition):
    """What a question names, without reading any claim: the preview of the chat page."""
    nearby: list[AgentConcept] = []


class AgentClaim(Schema):
    """A claim reduced to what an assistant needs. Every number is the site's own."""
    claim_id: str
    kind: str
    participants: list[ClaimParticipant]
    comparators: list[ClaimParticipant]
    others: list[ClaimParticipant]  # cited in another role: population, measuring tool
    comparator_category: str
    comparator_texts: list[str]
    qualifiers: list[ClaimQualifier]
    score: float | None
    confidence: float
    disagreement: float
    supporting_count: int  # results, not studies: one study can give several
    contradicting_count: int
    neutral_count: int
    source_count: int
    # Results above include those left out of the score: studies older than the reviews,
    # assumed covered by them. counted_studies is the number of votes in the score.
    counted_studies: int
    review_count: int
    set_aside_agreeing: int
    set_aside_disagreeing: int
    disputed: bool


class AgentClaimRead(AgentClaim):
    api_url: str
    page_url: str


class ClaimLink(Schema):
    """A claim citing a concept in another role. Its numbers are in the linked reading."""
    claim_id: str
    kind: str
    participants: list[ClaimParticipant]
    comparators: list[ClaimParticipant]
    others: list[ClaimParticipant]
    api_url: str
    page_url: str


class RelatedLink(Schema):
    label: str
    api_url: str


class DossierRead(Schema):
    """What the base holds on a question. `total` counts every item of every page."""
    question: str
    lang: str
    date: Date
    recognition: Recognition
    nearby: list[AgentConcept] = []
    subtypes: list[AgentConcept] = []
    subtypes_total: int = 0
    related: list[RelatedLink] = []
    partial_match: bool = False  # no claim joins every concept: these join two of them
    claims_total: int = 0
    disputed_total: int = 0
    elsewhere_total: int = 0
    rollups_total: int = 0
    claims: list[AgentClaimRead] = []
    elsewhere: list[ClaimLink] = []
    rollups: list[AgentClaimRead] = []
    total: int = 0
    page: int = 1
    next_url: str | None = None
    restart_url: str | None = None  # the base changed since the previous page


class AgentEvidence(Schema):
    """One recorded result behind a claim."""
    source_id: UUID
    title: str
    authors: str
    year: int | None
    publication_url: str
    publication_notice: PublicationNotice | None = None  # retracted or withdrawn: never counted
    direction: str
    statement_kind: str  # only "finding" counts in the score
    within_group: bool
    weight_percent: float
    assertion: str | None  # wording of the extraction, not a quotation
    note: str | None
    scope: dict[str, str]
    api_url: str
    page_url: str


class ClaimRead(Schema):
    lang: str
    date: Date
    claim: AgentClaimRead
    report_url: str
    partial_reading: bool  # the concept of the address is not a participant
    sources: list[AgentEvidence] = []
    total: int = 0
    page: int = 1
    next_url: str | None = None
    restart_url: str | None = None  # the base changed since the previous page


class AgentFinding(Schema):
    relation_id: UUID
    kind: str
    direction: str
    roles: list[ClaimParticipant]
    assertion: str | None
    note: str | None
    scope: dict[str, str]
    passage: str | None  # quotation of the publication, when it was located
    passage_url: str | None
    passage_assessment: str | None  # located, scope (wider or narrower) or conflict with the recorded result
    passage_note: str | None
    page_url: str


class StudyRead(Schema):
    lang: str
    date: Date
    source_id: UUID
    title: str
    authors: str
    year: int | None
    journal: str | None
    publication_url: str
    publication_notice: PublicationNotice | None = None  # retracted or withdrawn: never counted
    page_url: str
    report_url: str
    findings: list[AgentFinding] = []
    total: int = 0
    page: int = 1
    next_url: str | None = None
    restart_url: str | None = None  # the base changed since the previous page
