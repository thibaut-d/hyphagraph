"""An attributed edition is separate from study effects and their historical basis."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.source_revision import SourceRevision
from app.services.publication_passages import finding_key
from app.services.relation_service import RelationService

# Public edition checked against page 30 of the June 2025 HAS guideline.
# No dependence on deployment-specific document or entity UUIDs.
HAS = {
    "issuer": "Haute Autorité de santé",
    "jurisdiction": "FR",
    "edition": "2025-06",
    "language": "fr",
    "locator": "R.106 · p. 30 · AE",
    "document_sha256": "ba8b6ba65f6fd244dc330840afe5633bbd9f6f28e652c937c93039bf568ca948",
    "url": "https://www.has-sante.fr/upload/docs/application/pdf/2025-07/"
    "fibromyalgie_de_ladulte_conduite_diagnostique_et_strategie_therapeutique_-_recommandations.pdf#page=30",
    "excerpt": "il n’est pas possible de recommander l’acupuncture dans la fibromyalgie.",
}
HAS_KEY = "8b334143eea40c0fa8eb5d3e546bea0c4e56910ee6a6f18140087bb8032f2bef"


async def linked_guidance(db: AsyncSession, subjects: list[set[str]]) -> list:
    if not any({"fibromyalgia", "acupuncture"} <= group for group in subjects):
        return []
    ids = await db.scalars(
        select(Relation.id)
        .join(SourceRevision, SourceRevision.source_id == Relation.source_id)
        .join(RelationRevision, RelationRevision.relation_id == Relation.id)
        .where(
            SourceRevision.is_current.is_(True),
            SourceRevision.status == "confirmed",
            SourceRevision.year == 2025,
            SourceRevision.url == HAS["url"].split("#")[0],
            RelationRevision.is_current.is_(True),
            RelationRevision.status == "confirmed",
            RelationRevision.scope["guidance_key"].as_string() == "fm/R.106",
        )
    )
    candidates = ids.all()
    if len(candidates) != 1:
        return []
    row = await RelationService(db).get(candidates[0])
    return [(row, HAS)] if finding_key(row) == HAS_KEY else []
