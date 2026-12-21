"""Import a verified pain guidance bundle. Default to a rollback, even on success."""

import argparse
import asyncio
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from pydantic import BaseModel, Field, model_validator
from sqlalchemy import func, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import engine  # noqa: E402
from app.llm.schemas import (  # noqa: E402
    EntityCategory,
    ExtractedEntity,
    ExtractedRelation,
    ExtractedRelationEvidenceContext,
    ExtractedRole,
)
from app.models.relation_revision import RelationRevision  # noqa: E402
from app.models.source_revision import SourceRevision  # noqa: E402
from app.models.staged_extraction import (  # noqa: E402
    ExtractionStatus,
    ExtractionType,
    StagedExtraction,
)
from app.models.user import User  # noqa: E402
from app.schemas.source import SourceWrite  # noqa: E402
from app.services.extraction_review.materialization import (  # noqa: E402
    materialize_entity,
    materialize_relation,
    resolve_entity_or_compound,
)
from app.services.extraction_review_service import ExtractionReviewService  # noqa: E402
from app.services.extraction_text_span_validator import TextSpanValidator  # noqa: E402
from app.services.inference.claims import group_claims  # noqa: E402
from app.services.relation_service import RelationService  # noqa: E402
from app.services.source_service import SourceService  # noqa: E402
from app.utils.revision_helpers import create_new_revision  # noqa: E402

IMPORT = "pain-guidance-2026-12"
MODEL = "Codex (GPT-6)"
STRICT = TextSpanValidator(validation_level="strict", allow_fuzzy_match=False)


class Item(BaseModel):
    document: str
    locator: str
    page: int = Field(ge=1)
    start: int = Field(ge=0)
    end: int
    conditions: str
    targets: str
    position: str
    grade: str
    statement_fr: str
    span: str = Field(min_length=10, max_length=1000)

    def roles(self) -> list[ExtractedRole]:
        return [
            ExtractedRole(role_type=role, entity_slug=slug)
            for role, names in (("condition", self.conditions), ("target", self.targets))
            for slug in names.split(",")
        ]


class Document(BaseModel):
    key: str
    title: str
    issuer: str
    year: int
    jurisdiction: str
    kind: str
    scope: str
    topic: str
    format: str
    url: str
    sha256: str
    previous_sha256: str | None = None
    pmid: str | None = None
    doi: str | None = None
    items: list[Item] = Field(min_length=1)

    @model_validator(mode="after")
    def check_passages(self) -> "Document":
        if len({r.locator for r in self.items}) != len(self.items):
            raise ValueError(f"{self.key} duplicate locator")
        for r in self.items:
            if r.document != self.key or len(r.span) != r.end - r.start:
                raise ValueError(f"{self.key} invalid offsets or document for {r.locator}")
        spans = "\n".join(r.span for r in self.items)
        if hashlib.sha256(spans.encode()).hexdigest() != self.sha256:
            raise ValueError(f"{self.key} passage digest mismatch")
        return self

    def link(self, item: Item) -> str:
        if self.format in {"pdf", "pdf_transcript"}:
            return f"{self.url}#page={item.page}"
        return self.url

    def body(self, items: list[Item]) -> str:
        return "\n\n".join(f"{r.locator} · {self.link(r)}\n{r.span}" for r in items)

    def extraction(self, item: Item) -> ExtractedRelation:
        # The controlled extraction vocabulary has no recommendation predicate.
        # A prescribing position is neither a treatment effect nor a study vote.
        ref = f"{self.issuer} {self.year} · {item.locator}"
        if self.format in {"pdf", "pdf_transcript"} and not item.locator.startswith("p. "):
            ref += f" · p. {item.page}"
        if item.grade:
            ref += f" · {item.grade}"
        label = f"{ref} — {item.statement_fr}"
        return ExtractedRelation(
            relation_type="other",
            roles=item.roles(),
            text_span=item.span,
            confidence="high",
            scope={
                "guidance_batch": IMPORT,
                "guidance_key": f"{self.key}/{item.locator}",
                "guidance_type": self.kind,
                "guidance_position": item.position,
                "guidance_grade": item.grade or None,
                "guidance_scope": self.scope,
                "jurisdiction": self.jurisdiction,
                "passage_url": self.link(item),
                "guidance_digest": hashlib.sha256(item.model_dump_json().encode()).hexdigest(),
            },
            notes=f"{label} · Indexation automatique à vérifier.",
            evidence_context=ExtractedRelationEvidenceContext(
                statement_kind="background",
                study_design="guideline" if self.kind == "guideline" else "background",
                assertion_text=label,
            ),
        )


class Concept(BaseModel):
    slug: str
    category: EntityCategory
    mention: str


class Bundle(BaseModel):
    sources: list[Document] = Field(min_length=1)
    concepts: list[Concept]


async def extend_source(db: AsyncSession, doc: Document, source: SourceRevision, user: UUID) -> str:
    """Only extend a byte-for-byte known selection from the same publication."""
    meta = source.source_metadata
    previous = [
        r
        for r in await RelationService(db).list_by_source(source.source_id)
        if (r.scope or {}).get("guidance_batch") == IMPORT
    ]
    prefix = doc.items[: len(previous)]
    staged = (
        await db.scalars(
            select(StagedExtraction.materialized_relation_id).where(
                StagedExtraction.source_id == source.source_id,
                StagedExtraction.extraction_data["scope"]["guidance_batch"].as_string() == IMPORT,
            )
        )
    ).all()
    if (
        not prefix
        or len(previous) >= len(doc.items)
        or source.status != "confirmed"
        or source.confirmed_by_user_id is not None
        or meta.get("imported_via") != IMPORT
        or meta.get("guidance_document") != doc.key
        or meta.get("guidance_scope") != doc.scope
        or meta.get("guidance_type") != doc.kind
        or meta.get("jurisdiction") != doc.jurisdiction
        or (source.title, source.url, source.origin, source.year)
        != (doc.title, doc.url, doc.issuer, doc.year)
        or (meta.get("pmid"), meta.get("doi")) != (doc.pmid, doc.doi)
        or source.document_text != doc.body(prefix)
        or hashlib.sha256("\n".join(r.span for r in prefix).encode()).hexdigest()
        != doc.previous_sha256
        or {r.scope.get("guidance_digest") for r in previous}
        != {doc.extraction(r).scope["guidance_digest"] for r in prefix}
        or len(staged) != len(previous)
        or set(staged) != {r.id for r in previous}
    ):
        raise ValueError(f"{doc.key} source conflict, unsafe extension")
    body = doc.body(doc.items)
    fields = (
        "kind",
        "title",
        "authors",
        "year",
        "origin",
        "url",
        "trust_level",
        "calculated_trust_level",
        "summary",
        "created_with_llm",
        "document_format",
        "document_file_name",
        "status",
        "llm_review_status",
    )
    await create_new_revision(
        db,
        SourceRevision,
        "source_id",
        source.source_id,
        revision_data={
            **{name: getattr(source, name) for name in fields},
            "source_metadata": {**meta, "passages_sha256": doc.sha256},
            "document_text": body,
            "document_extracted_at": datetime.now(timezone.utc),
            "created_by_user_id": user,
        },
    )
    return body


async def source_for(db: AsyncSession, doc: Document, user: UUID) -> tuple[UUID, str, bool, bool]:
    match = [SourceRevision.url == doc.url, func.lower(SourceRevision.title) == doc.title.lower()]
    meta = SourceRevision.source_metadata
    if doc.pmid:
        match.append(meta["pmid"].as_string() == doc.pmid)
    if doc.doi:
        match.append(func.lower(meta["doi"].as_string()) == doc.doi.lower())
    existing = (
        await db.execute(
            select(SourceRevision).where(SourceRevision.is_current.is_(True), or_(*match))
        )
    ).scalar_one_or_none()
    if existing:
        info = existing.source_metadata or {}
        if doc.previous_sha256 and info.get("passages_sha256") == doc.previous_sha256:
            body = await extend_source(db, doc, existing, user)
            return existing.source_id, body, False, True
        if (
            existing.status != "confirmed"
            or not existing.document_text
            or any(r.span not in existing.document_text for r in doc.items)
            or any(
                v and info.get(k) and v.lower() != info[k].lower()
                for k, v in (("doi", doc.doi), ("pmid", doc.pmid), ("passages_sha256", doc.sha256))
            )
        ):
            raise ValueError(f"{doc.key} source conflict, check the existing edition")
        return existing.source_id, existing.document_text, False, False

    service = SourceService(db)
    metadata = {
        "source": "pubmed" if doc.format == "abstract" else "publisher",
        "imported_via": IMPORT,
        "guidance_document": doc.key,
        "guidance_type": doc.kind,
        "topic": doc.topic,
        "jurisdiction": doc.jurisdiction,
        "guidance_scope": doc.scope,
        "study_design": "guideline" if doc.kind == "guideline" else "other",
        "passages_sha256": doc.sha256,
        "content": "selected_passages",
        **doc.model_dump(include={"doi", "pmid"}, exclude_none=True),
    }
    source = await service.create(
        SourceWrite(
            kind="guideline" if doc.kind == "guideline" else "report",
            title=doc.title,
            origin=doc.issuer,
            year=doc.year,
            url=doc.url,
            source_metadata=metadata,
        ),
        user_id=user,
    )
    body = doc.body(doc.items)
    await service.add_document_to_source(
        source.id, body, "txt", f"{doc.key}-passages.txt", user_id=user, commit=False
    )
    return source.id, body, True, False


async def index(
    db: AsyncSession,
    source: UUID,
    body: str,
    user: UUID,
    item: ExtractedEntity | ExtractedRelation,
) -> UUID:
    is_entity = isinstance(item, ExtractedEntity)
    result = (
        STRICT.validate_entity(item, body) if is_entity else STRICT.validate_relation(item, body)
    )
    if result.flags or not result.is_valid or result.matched_span != item.text_span:
        raise ValueError(f"{source} failed passage verification: {result.flags}")
    staged, _ = await ExtractionReviewService(db).stage_extraction(
        ExtractionType.ENTITY if is_entity else ExtractionType.RELATION,
        item,
        source,
        result,
        llm_model=MODEL,
        llm_provider="openai",
        auto_materialize=False,
        commit=False,
    )
    if not staged.auto_commit_eligible:
        raise ValueError(f"{source} failed automatic admission")
    # Only materialize this record. The global auto-commit would touch unrelated jobs.
    if is_entity:
        ident = await materialize_entity(
            db, staged, user_id=user, llm_review_status="auto_verified"
        )
        staged.materialized_entity_id = ident
    else:
        ident = await materialize_relation(
            db, staged, user_id=user, llm_review_status="auto_verified"
        )
        staged.materialized_relation_id = ident
    staged.status = ExtractionStatus.AUTO_VERIFIED
    staged.auto_approved = True
    staged.review_notes = "Exact passage check only. No human or clinical review."
    await db.flush()
    return ident


async def ingest(db: AsyncSession, bundle: Bundle, user: UUID) -> list[dict]:
    documents = {doc.key: doc for doc in bundle.sources}
    if len(documents) != len(bundle.sources):
        raise ValueError("Duplicate document key")
    sources = {k: await source_for(db, doc, user) for k, doc in documents.items()}
    if len({s[0] for s in sources.values()}) != len(sources):
        raise ValueError("Two documents match the same source")
    concepts = {c.slug: c for c in bundle.concepts}
    required = {role.entity_slug for d in bundle.sources for r in d.items for role in r.roles()}
    added = []
    for slug in sorted(required):
        if await resolve_entity_or_compound(db, slug):
            continue
        if slug not in concepts:
            raise ValueError(f"Unmapped concept {slug}")
        c = concepts[slug]
        key = next(
            (
                d.key
                for d in bundle.sources
                for r in d.items
                if c.mention in r.span and slug in {role.entity_slug for role in r.roles()}
            ),
            None,
        )
        if key is None:
            raise ValueError(f"Missing original mention for {slug}")
        sid, body, _, _ = sources[key]
        await index(
            db,
            sid,
            body,
            user,
            ExtractedEntity(
                slug=slug,
                text_span=c.mention,
                category=c.category,
                confidence="high",
            ),
        )
        added.append(slug)

    report = []
    service = RelationService(db)
    for k, doc in documents.items():
        sid, body, created, extended = sources[k]
        current = await service.list_by_source(sid)
        imported = [r for r in current if (r.scope or {}).get("guidance_batch") == IMPORT]
        expected = [doc.extraction(r) for r in doc.items]
        if not imported:
            previous = await db.scalar(
                select(StagedExtraction.id)
                .where(
                    StagedExtraction.source_id == sid,
                    StagedExtraction.extraction_data["scope"]["guidance_batch"].as_string()
                    == IMPORT,
                )
                .limit(1)
            )
            if previous:
                raise ValueError(f"{k} previous import found without active relations")
        if not imported or extended:
            for statement in expected[len(imported) :]:
                await index(db, sid, body, user, statement)
        # Re-read with the canonical service, not just the in-memory extraction data.
        actual = [
            r
            for r in await service.list_by_source(sid)
            if (r.scope or {}).get("guidance_batch") == IMPORT
        ]
        if len(actual) != len(expected) or {r.scope["guidance_digest"] for r in actual} != {
            e.scope["guidance_digest"] for e in expected
        }:
            raise ValueError(f"{k} existing guidance does not match the register")
        attributed = await db.scalar(
            select(func.count(RelationRevision.created_by_user_id)).where(
                RelationRevision.relation_id.in_([r.id for r in actual]),
                RelationRevision.is_current.is_(True),
            )
        )
        if attributed != len(actual) or any(
            len(r.roles) < 2 or not all(role.entity_slug for role in r.roles) for r in actual
        ):
            raise ValueError(f"{k} missing attribution or role")
        if any(c.source_votes() for c in group_claims(actual, {})):
            raise ValueError(f"{k} recommendations must not contribute study votes")
        # Older resolvers can drop "-disorder" and silently index exposure instead.
        by_key = {r.scope["guidance_key"]: r for r in actual}
        for item in doc.items:
            relation = by_key[f"{k}/{item.locator}"]
            for role in item.roles():
                if role.entity_slug.endswith("-use-disorder") and not any(
                    r.entity_slug == role.entity_slug and r.role_type == role.role_type
                    for r in relation.roles
                ):
                    raise ValueError(f"{k}/{item.locator}: verify use disorder role")
        report.append(
            dict(
                document=k,
                source=str(sid),
                new_source=created,
                extended=extended,
                total=len(actual),
                added=len(actual) - len(imported),
            )
        )
    return [{"new_concepts": added}, *report]


async def run(bundle: Bundle, apply: bool) -> None:
    try:
        # SourceService commits its own writes. Savepoints keep the whole batch atomic.
        async with engine.connect() as conn:
            transaction = await conn.begin()
            await conn.execute(
                text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": IMPORT}
            )
            async with AsyncSession(
                bind=conn, expire_on_commit=False, join_transaction_mode="create_savepoint"
            ) as db:
                user = (
                    await db.execute(
                        select(User.id)
                        .where(User.is_active.is_(True), User.is_superuser.is_(True))
                        .order_by(User.created_at)
                        .limit(1)
                    )
                ).scalar_one()
                report = await ingest(db, bundle, user)
                await db.commit()
            if apply:
                await transaction.commit()
            else:
                await transaction.rollback()
            print(json.dumps({"applied": apply, "report": report}))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("bundle", type=argparse.FileType("rb"))
    args = parser.parse_args()
    asyncio.run(run(Bundle.model_validate_json(args.bundle.read()), args.apply))
