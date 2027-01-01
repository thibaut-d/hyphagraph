"""Answers for AI assistants, built from the site's own readings."""
import asyncio
import json
from collections.abc import Callable, Sequence
from datetime import datetime, timezone
from itertools import combinations
from typing import Literal
from urllib.parse import quote
from uuid import UUID

from pydantic import BaseModel, TypeAdapter
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.source_revision import SourceRevision
from app.schemas.agent import (
    AgentClaim,
    AgentClaimRead,
    AgentConcept,
    AgentEvidence,
    AgentFinding,
    ClaimLink,
    ClaimRead,
    ConceptsRead,
    DossierRead,
    Recognition,
    RelatedLink,
    StudyRead,
)
from app.schemas.explanation import ExplanationRead
from app.schemas.inference import ClaimParticipant
from app.schemas.source import PublicationNotice
from app.services.agent.claims import (
    about_all,
    compact,
    compact_claims,
    compact_rollups,
    ranked,
    smallest_reading,
)
from app.services.agent.concepts import nearby_terms, recognise
from app.services.agent.render import (
    claim_item,
    claim_markdown,
    clip,
    dossier_markdown,
    link_item,
    page_of,
    study_markdown,
)
from app.services.entity_service import EntityService
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.explanation_service import ExplanationService
from app.services.inference.math import normalize_direction
from app.services.inference.read_models import load_display_names
from app.services.inference.response_cache import READINGS, graph_stamp
from app.services.relation_service import RelationService
from app.services.source_service import SourceService
from app.utils.errors import AppException, ErrorCode
from app.utils.publication_notices import publication_notice

Format = Literal["md", "json"]

# Each pair of concepts adds a link: five concepts already make fifteen.
MAX_CONCEPTS = 5
MAX_AMBIGUOUS = 5
MAX_SUBTYPES = 15

_EXPLANATION = TypeAdapter(ExplanationRead)
_ORDER = {"contradicts": 0, "supports": 1, "neutral": 2}


def _not_found(message: str, **context: str) -> AppException:
    return AppException(status_code=404, error_code=ErrorCode.NOT_FOUND, message=message, context=context)


def _authors(names: list[str] | None) -> str:
    names = names or []
    return clip(", ".join(names[:3]) + (" et al." if len(names) > 3 else ""), 200) or "?"


def _note(notes: dict[str, str] | None, lang: str) -> str | None:
    notes = notes or {}
    return clip(notes.get(lang) or notes.get("en") or next(iter(notes.values()), None))


def _scope(scope: dict | None) -> dict[str, str]:
    return {clip(key, 60) or "": clip(str(value), 200) or "" for key, value in list((scope or {}).items())[:12]}

# A first reading of a large concept takes seconds on a single process. The calls waiting here
# have not touched the database yet, so they leave its connections to the rest of the site.
_TURNS = asyncio.Semaphore(4)


class AgentService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # ---------------------------------------------------------------- addresses

    @staticmethod
    def _site() -> str:
        return settings.FRONTEND_URL.rstrip("/")

    def _query(self, lang: str, fmt: Format, page: int = 1, version: int | None = None) -> str:
        """`version` is the state of the base: the next page says when it has changed."""
        return (
            f"lang={lang}" + ("&format=json" if fmt == "json" else "") + (f"&page={page}" if page > 1 else "")
            + (f"&version={version}" if version is not None else "")
        )

    async def _version(self, asked: int | None) -> tuple[int | None, bool]:
        """The state of the base, and whether it differs from the one asked for."""
        now = await graph_stamp(self.db)
        return now, asked is not None and now is not None and asked != now

    def _dossier_url(self, question: str, lang: str, fmt: Format, page: int = 1, version: int | None = None) -> str:
        return f"{self._site()}/api/agent/dossier?q={quote(question, safe='')}&{self._query(lang, fmt, page, version)}"

    def _claim_url(
        self, slug: str, claim_id: str, lang: str, fmt: Format, page: int = 1, version: int | None = None,
    ) -> str:
        return f"{self._site()}/api/agent/claims/{quote(slug, safe='')}/{claim_id}?{self._query(lang, fmt, page, version)}"

    def _study_url(self, source_id: UUID, lang: str, fmt: Format, page: int = 1, version: int | None = None) -> str:
        return f"{self._site()}/api/agent/studies/{source_id}?{self._query(lang, fmt, page, version)}"

    def _claim_page(self, slug: str, claim_id: str) -> str:
        return f"{self._site()}/entities/{quote(slug, safe='')}/claims/{claim_id}"

    @staticmethod
    def _report_url(page_url: str) -> str:
        """Opens the report form about this record. The visitor checks the text and sends it."""
        return f"{page_url}?report=ai"

    # ------------------------------------------------------------------ answers

    async def concepts(self, question: str, lang: str) -> ConceptsRead:
        found = self._limited(await recognise(self.db, question, lang))
        return ConceptsRead(**found.model_dump(), nearby=await self._nearby(found, lang))

    async def dossier(
        self, question: str, lang: str, page: int = 1, fmt: Format = "md", version: int | None = None,
    ) -> DossierRead:
        async with _TURNS:
            return await self._dossier(question, lang, page, fmt, version)

    async def _dossier(
        self, question: str, lang: str, page: int, fmt: Format, version: int | None,
    ) -> DossierRead:
        now, changed = await self._version(version)
        found = self._limited(await recognise(self.db, question, lang))
        slugs = {c.entity_id: c.slug for c in found.concepts}
        ids = list(slugs)
        asked = [f"concept:{c.slug}" for c in found.concepts]

        def linked(concept: AgentConcept, *others: str) -> AgentConcept:
            return concept.model_copy(update={
                "api_url": self._dossier_url(" ".join([*others, f"concept:{concept.slug}"]), lang, fmt),
                "page_url": f"{self._site()}/entities/{quote(concept.slug, safe='')}",
            })

        nearby = [linked(c, *asked) for c in await self._nearby(found, lang)]
        waiting = [term.matched for term in found.ambiguous]
        recognition = Recognition(
            concepts=[linked(c) for c in found.concepts],
            ambiguous=[
                term.model_copy(update={"candidates": [
                    linked(c, *asked, *(w for w in waiting if w != term.matched)) for c in term.candidates
                ]})
                for term in found.ambiguous
            ],
            ignored=found.ignored,
        )

        # (reading entity, claim): an explanation is asked from the reading that held the claim.
        own: list[tuple[str, AgentClaim]] = []
        other: list[AgentClaim] = []
        rollups: list[AgentClaim] = []
        partial = False
        if ids:
            own, other = await self._joining(ids, slugs)
        if len(ids) == 1:
            rollups = ranked(await compact_rollups(self.db, ids[0]))
        if len(ids) > 2 and not own:
            known: dict[str, tuple[str, AgentClaim]] = {}
            cited = {c.claim_id: c for c in other}
            for pair in combinations(ids, 2):
                pair_own, pair_other = await self._joining(list(pair), slugs)
                known |= {c.claim_id: (slug, c) for slug, c in pair_own}
                cited |= {c.claim_id: c for c in pair_other}
            by_id = {c.claim_id: slug for slug, c in known.values()}
            own = [(by_id[c.claim_id], c) for c in ranked([c for _, c in known.values()])]
            other = ranked([c for c in cited.values() if c.claim_id not in known])
            partial = bool(own)

        def read(slug: str, claim: AgentClaim) -> AgentClaimRead:
            return AgentClaimRead(
                **claim.model_dump(), api_url=self._claim_url(slug, claim.claim_id, lang, fmt),
                page_url=self._claim_page(slug, claim.claim_id),
            )

        def link(claim: AgentClaim) -> ClaimLink:
            # Only a participant's reading has all the numbers.
            reader = next((p for p in claim.participants if p.entity_id in slugs), claim.participants[0])
            slug = reader.entity_slug or str(reader.entity_id)
            return ClaimLink(
                **claim.model_dump(include={"claim_id", "kind", "participants", "comparators", "others"}),
                api_url=self._claim_url(slug, claim.claim_id, lang, fmt),
                page_url=self._claim_page(slug, claim.claim_id),
            )

        # (section, reading entity, claim). Addresses are added only to the items of the page.
        items: list[tuple[str, str, AgentClaim]] = [
            *(("claims", slug, c) for slug, c in own),
            *(("elsewhere", "", c) for c in other),
            *(("rollups", slugs[ids[0]], c) for c in rollups),
        ]

        def complete(item: tuple[str, str, AgentClaim]) -> AgentClaimRead | ClaimLink:
            section, slug, claim = item
            return link(claim) if section == "elsewhere" else read(slug, claim)

        children = await EntitySubsumptionService(self.db).children(ids[0]) if len(ids) == 1 else []
        names = await load_display_names(self.db, {c.entity_id for c in children[:MAX_SUBTYPES]})
        shell = DossierRead(
            restart_url=self._dossier_url(question, lang, fmt) if changed else None,
            question=clip(question, 500) or "", lang=lang, date=_today(), recognition=recognition, nearby=nearby,
            subtypes=[
                linked(AgentConcept(
                    entity_id=c.entity_id, slug=c.slug, matched="",
                    name=self._name(names.get(c.entity_id, {}), c.slug, lang),
                )) for c in children[:MAX_SUBTYPES]
            ],
            subtypes_total=len(children),
            related=self._related(found.concepts, lang, fmt),
            partial_match=partial, claims_total=len(own), disputed_total=sum(c.disputed for _, c in own),
            elsewhere_total=len(other), rollups_total=len(rollups), total=len(items),
        )

        def text(item: tuple[str, str, AgentClaim]) -> str:
            value = complete(item)
            return claim_item(value, lang) if isinstance(value, AgentClaimRead) else link_item(value, lang)

        chosen, next_url = self._page(
            items, page, fmt, shell, dossier_markdown, text, complete,
            lambda n: self._dossier_url(question, lang, fmt, n, now),
        )
        return shell.model_copy(update={
            "page": page, "next_url": next_url,
            **{field: [complete(item) for item in chosen if item[0] == field]
               for field in ("claims", "elsewhere", "rollups")},
        })

    async def claim(
        self, entity_ref: str, claim_id: str, lang: str, page: int = 1, fmt: Format = "md", version: int | None = None,
    ) -> ClaimRead:
        async with _TURNS:
            return await self._claim(entity_ref, claim_id, lang, page, fmt, version)

    async def _claim(
        self, entity_ref: str, claim_id: str, lang: str, page: int, fmt: Format, version: int | None,
    ) -> ClaimRead:
        now, changed = await self._version(version)
        entity = await EntityService(self.db).get_by_ref(entity_ref)
        explanation = await self._explanation(entity.id, claim_id)
        claim = explanation.claim
        shell = ClaimRead(
            restart_url=self._claim_url(entity.slug, claim_id, lang, fmt) if changed else None,
            lang=lang, date=_today(), total=len(explanation.source_chain),
            claim=AgentClaimRead(
                **compact(claim, []).model_dump(),
                api_url=self._claim_url(entity.slug, claim_id, lang, fmt),
                page_url=self._claim_page(entity.slug, claim_id),
            ),
            report_url=self._report_url(self._claim_page(entity.slug, claim_id)),
            partial_reading=entity.id not in {p.entity_id for p in claim.participants},
        )
        chain = sorted(explanation.source_chain, key=lambda s: (
            s.statement_kind != "finding", _ORDER.get(s.relation_direction, 2), -s.contribution_percentage,
            str(s.relation_id),
        ))
        notices = await self._notices({s.source_id for s in chain})
        rows = [
            AgentEvidence(
                source_id=s.source_id, title=clip(s.source_title, 300) or "?", authors=_authors(s.source_authors),
                year=s.source_year, publication_url=s.source_url or "",
                publication_notice=notices.get(s.source_id), direction=s.relation_direction,
                statement_kind=s.statement_kind, within_group=s.within_group,
                weight_percent=round(s.contribution_percentage, 3), assertion=clip(s.relation_assertion),
                note=_note(s.relation_notes, lang), scope=_scope(s.relation_scope),
                api_url=self._study_url(s.source_id, lang, fmt), page_url=f"{self._site()}/sources/{s.source_id}",
            )
            for s in chain
        ]
        chosen, next_url = self._page(
            rows, page, fmt, shell, claim_markdown,
            lambda row: claim_markdown(shell.model_copy(update={"sources": [row]})), lambda row: row,
            lambda n: self._claim_url(entity.slug, claim_id, lang, fmt, n, now), whole=True,
        )
        return shell.model_copy(update={"sources": chosen, "page": page, "next_url": next_url})

    async def study(
        self, source_id: UUID, lang: str, page: int = 1, fmt: Format = "md", version: int | None = None,
    ) -> StudyRead:
        async with _TURNS:
            return await self._study(source_id, lang, page, fmt, version)

    async def _study(
        self, source_id: UUID, lang: str, page: int, fmt: Format, version: int | None,
    ) -> StudyRead:
        now, changed = await self._version(version)
        source = await SourceService(self.db).get(source_id)
        relations = await RelationService(self.db).list_by_source(source_id)
        names = await load_display_names(self.db, {role.entity_id for r in relations for role in r.roles})
        shell = StudyRead(
            restart_url=self._study_url(source_id, lang, fmt) if changed else None,
            lang=lang, date=_today(), source_id=source.id, title=clip(source.title, 300) or "?",
            authors=_authors(source.authors), year=source.year, journal=clip(source.origin, 200),
            publication_url=source.url or "", publication_notice=source.publication_notice,
            page_url=f"{self._site()}/sources/{source.id}",
            report_url=self._report_url(f"{self._site()}/sources/{source.id}"),
            total=len(relations),
        )
        rows = [
            AgentFinding(
                relation_id=r.id, kind=r.kind or "other", direction=normalize_direction(r.direction),
                roles=[
                    ClaimParticipant(
                        role_type=role.role_type, entity_id=role.entity_id, entity_slug=role.entity_slug,
                        display_names=names.get(role.entity_id, {}),
                    ) for role in r.roles
                ],
                assertion=clip((r.evidence_context or {}).get("assertion_text")), note=_note(r.notes, lang),
                scope=_scope(r.scope), passage=clip(r.passage.excerpt) if r.passage else None,
                passage_url=r.passage.url if r.passage else None,
                passage_assessment=r.passage.assessment if r.passage else None,
                passage_note=clip(r.passage.note.get(lang)) if r.passage else None,
                page_url=f"{self._site()}/relations/{r.id}",
            )
            for r in sorted(relations, key=lambda r: str(r.id))
        ]
        chosen, next_url = self._page(
            rows, page, fmt, shell, study_markdown,
            lambda row: study_markdown(shell.model_copy(update={"findings": [row]})), lambda row: row,
            lambda n: self._study_url(source_id, lang, fmt, n, now), whole=True,
        )
        return shell.model_copy(update={"findings": chosen, "page": page, "next_url": next_url})

    # ------------------------------------------------------------------- pieces

    @staticmethod
    def _limited(found: Recognition) -> Recognition:
        """Names beyond the limits are reported with the unused words, never dropped."""
        extra = [c.matched for c in found.concepts[MAX_CONCEPTS:]]
        extra += [term.matched for term in found.ambiguous[MAX_AMBIGUOUS:]]
        return Recognition(
            concepts=found.concepts[:MAX_CONCEPTS], ambiguous=found.ambiguous[:MAX_AMBIGUOUS],
            ignored=[*found.ignored, *extra],
        )

    async def _nearby(self, found: Recognition, lang: str) -> list[AgentConcept]:
        known = {c.entity_id for c in found.concepts}
        return [c for c in await nearby_terms(self.db, found.ignored, lang) if c.entity_id not in known]

    async def _joining(
        self, ids: list[UUID], slugs: dict[UUID, str],
    ) -> tuple[list[tuple[str, AgentClaim]], list[AgentClaim]]:
        reader = await smallest_reading(self.db, ids)
        both, elsewhere = about_all(await compact_claims(self.db, reader), set(ids))
        return [(slugs[reader], c) for c in ranked(both)], ranked(elsewhere)

    def _related(self, concepts: list[AgentConcept], lang: str, fmt: Format) -> list[RelatedLink]:
        """Narrower files: each concept alone, and each pair when there are more than two."""
        if len(concepts) < 2:
            return []
        groups = [(c,) for c in concepts]
        pairs = list(combinations(concepts, 2)) if len(concepts) > 2 else []
        return [
            RelatedLink(
                label=" + ".join(c.name for c in group),
                api_url=self._dossier_url(" ".join(f"concept:{c.slug}" for c in group), lang, fmt),
            )
            for group in [*pairs, *groups]
        ]

    @staticmethod
    def _name(names: dict[str, str], slug: str, lang: str) -> str:
        return names.get(lang) or names.get("en") or slug.replace("-", " ")

    async def _notices(self, source_ids: set[UUID]) -> dict[UUID, PublicationNotice]:
        rows = await self.db.execute(
            select(SourceRevision.source_id, SourceRevision.source_metadata)
            .where(SourceRevision.source_id.in_(source_ids), SourceRevision.is_current.is_(True))
        )
        found = {source_id: publication_notice(metadata) for source_id, metadata in rows}
        return {source_id: PublicationNotice(**notice) for source_id, notice in found.items() if notice}

    async def _explanation(self, entity_id: UUID, claim_id: str) -> ExplanationRead:
        """The explanation shown on the site, from the same cache entry as /api/explain."""
        key = ("explain", str(entity_id), claim_id, json.dumps(None))
        stamp = await graph_stamp(self.db)
        body = READINGS.get(key, stamp)
        if body is not None:
            return _EXPLANATION.validate_json(body)
        try:
            explanation = await ExplanationService(self.db).explain_claim(
                entity_id, claim_id, None, selection=READINGS.direct_claim(entity_id, claim_id, stamp),
            )
        except ValueError as error:
            raise _not_found("Claim not found for this entity", claim_id=claim_id) from error
        READINGS.put(key, stamp, _EXPLANATION.dump_json(explanation, by_alias=True))
        return explanation

    @staticmethod
    def _page(
        items: Sequence, page: int, fmt: Format, shell: BaseModel, render: Callable[..., str],
        text: Callable[..., str], value: Callable[..., BaseModel], url: Callable[[int], str], *, whole: bool = False,
    ) -> tuple[list, str | None]:
        """The items of one page and the address of the next. `whole`: text() renders the
        shell around the item, which is then deducted."""
        longest = shell.model_copy(update={"page": 99_999, "next_url": url(99_999)})
        markdown = len(render(longest).encode())
        empty = markdown if fmt == "md" else len(longest.model_dump_json().encode())
        bare = len(render(shell).encode()) if whole else 0

        def size(item) -> int:
            if fmt == "json":
                return len(value(item).model_dump_json().encode()) + 1
            return len(text(item).encode()) - bare + 2

        chosen, more, pages = page_of(items, size, empty, page)
        if chosen is None:
            raise _not_found("No such page", pages=str(pages))
        return chosen, url(page + 1) if more else None


def _today():
    return datetime.now(timezone.utc).date()
