from typing import Optional
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.relation_repo import RelationRepository
from app.schemas.common_types import ScopeFilter
from app.schemas.inference import InferenceDetailRead, InferenceRead
from app.services.inference.claims import Claim, group_claims, load_source_trust
from app.services.inference.detail_views import build_inference_detail_read
from app.services.inference.read_models import build_inference_read, matches_scope, relation_reads
from app.services.source_service import SourceService


class InferenceService:
    """Derive knowledge from documented relations: claim-level inferences per entity.

    The aggregation model is documented in app/services/inference/claims.py and
    docs/architecture/COMPUTED_RELATIONS.md.
    """

    def __init__(
        self,
        db: AsyncSession,
        *,
        source_service: SourceService | None = None,
    ):
        self.db = db
        self.repo = RelationRepository(db)
        self.source_service = source_service or SourceService(db)

    async def _list_filtered_relations(
        self,
        entity_id: UUID,
        scope_filter: Optional[ScopeFilter] = None,
    ):
        relations = await self.repo.list_by_entity(entity_id)
        if scope_filter:
            return [relation for relation in relations if matches_scope(relation, scope_filter)]
        return relations

    async def infer_for_entity(
        self,
        entity_id: UUID,
        scope_filter: Optional[ScopeFilter] = None,
    ) -> InferenceRead:
        """Relations of the entity grouped by kind, and the claims it takes part in.

        Args:
            entity_id: Entity to compute inferences for
            scope_filter: Only relations whose scope contains all these key/values
                (e.g. {"population": "adults"}).
        """
        relations = await self._list_filtered_relations(entity_id, scope_filter)
        return await build_inference_read(self.db, entity_id, relations)

    async def get_detail_for_entity(
        self,
        entity_id: UUID,
        scope_filter: Optional[ScopeFilter] = None,
    ) -> InferenceDetailRead:
        inference = await self.infer_for_entity(entity_id, scope_filter=scope_filter)
        return await build_inference_detail_read(
            inference=inference,
            source_service=self.source_service,
        )

    async def get_claim(
        self,
        entity_id: UUID,
        claim_id: str,
        scope_filter: Optional[ScopeFilter] = None,
    ) -> Claim | None:
        """One claim of the entity with its per-relation evidence (for explanations)."""
        relations = await self._list_filtered_relations(entity_id, scope_filter)
        reads = await relation_reads(self.db, relations)
        source_trust = await load_source_trust(self.db, {r.source_id for r in reads})
        return next((c for c in group_claims(reads, source_trust) if c.claim_id == claim_id), None)
