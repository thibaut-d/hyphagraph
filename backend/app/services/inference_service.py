from typing import Optional
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.relation_repo import RelationRepository, RelationSelection
from app.schemas.common_types import ScopeFilter
from app.schemas.inference import (
    ClaimInference,
    DomainReadingRead,
    InferenceDetailRead,
    InferenceRead,
)
from app.services.entity_subsumption_service import EntitySubsumptionService
from app.services.inference.claims import (
    Claim,
    group_claims,
    load_source_designs,
    load_source_trust,
)
from app.services.inference.detail_views import build_inference_detail_read
from app.services.inference.merged_claims import current_claim_id
from app.services.inference.read_models import (
    build_domain_read,
    build_inference_read,
    build_rollup_read,
    matches_scope,
    relation_reads,
    resolve_entity_slugs,
)
from app.services.inference.rollup import group_rollup_claims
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
        return self._filter(await self.repo.list_by_entity(entity_id), scope_filter)

    async def _descendant_relations(self, entity_id: UUID, scope_filter: Optional[ScopeFilter] = None):
        """Subtypes of the entity (is-a hierarchy) and their relations, for roll-up claims."""
        descendants = await EntitySubsumptionService(self.db).descendant_ids(entity_id)
        return descendants, self._filter(await self.repo.list_by_entities(descendants), scope_filter)

    @staticmethod
    def _filter(relations, scope_filter: Optional[ScopeFilter]):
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

    async def rollups_for_entity(
        self,
        entity_id: UUID,
        scope_filter: Optional[ScopeFilter] = None,
    ) -> list[ClaimInference]:
        """The entity read with its subtypes and subgroups, each claim with its breakdown.
        Served apart from infer_for_entity: it reads every subtype's relations."""
        relations = await self._list_filtered_relations(entity_id, scope_filter)
        descendants, descendant_relations = await self._descendant_relations(entity_id, scope_filter)
        return await build_rollup_read(self.db, entity_id, relations, descendants, descendant_relations)

    async def domains_for_entity(
        self,
        entity_id: UUID,
        scope_filter: Optional[ScopeFilter] = None,
    ) -> "DomainReadingRead":
        """The entity's treatment findings read by outcome domain (TODO-outcome-domains.md)."""
        relations = await self._list_filtered_relations(entity_id, scope_filter)
        return await build_domain_read(self.db, relations)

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

    async def current_claim_id(
        self, entity_id: UUID, former_id: str, scope_filter: Optional[ScopeFilter] = None,
    ) -> str | None:
        """The id of the entity's claim that had this id before an entity merge."""
        relations = await self._list_filtered_relations(entity_id, scope_filter)
        return await current_claim_id(self.db, await relation_reads(self.db, relations), former_id)

    async def get_claim(
        self,
        entity_id: UUID,
        claim_id: str,
        scope_filter: Optional[ScopeFilter] = None,
        *,
        selection: RelationSelection | None = None,
    ) -> Claim | None:
        """One claim of the entity with its per-relation evidence (for explanations):
        one of its own claims, or one of its roll-up claims (subtypes and subgroups)."""
        if scope_filter is not None:
            selection = None
        if selection is not None and selection.comparator_slugs:
            # A renamed comparator can move evidence between the placebo and active
            # groups without changing any relation revision.
            slugs = await resolve_entity_slugs(self.db, set(selection.comparator_slugs))
            if any(slugs.get(k) != v for k, v in selection.comparator_slugs.items()):
                selection = None
        if selection is not None:
            relations = await self.repo.list_by_entity(entity_id, selection=selection)
            if not relations:
                selection = None
        if selection is None:
            relations = await self._list_filtered_relations(entity_id, scope_filter)
        reads = await relation_reads(self.db, relations)
        source_trust = await load_source_trust(self.db, {r.source_id for r in reads})
        designs = await load_source_designs(self.db, {r.source_id for r in reads})
        own = next((c for c in group_claims(reads, source_trust, designs) if c.claim_id == claim_id), None)
        if selection is not None and (
            own is None or [e.relation.id for e in own.evidence] != selection.ordered_ids
        ):
            # A changed grouping requires the full reading, including possible roll-ups.
            return await self.get_claim(entity_id, claim_id, scope_filter)
        if own is not None:
            return own
        descendants, descendant_relations = await self._descendant_relations(entity_id, scope_filter)
        own_ids = {r.id for r in reads}
        extra = [r for r in await relation_reads(self.db, descendant_relations) if r.id not in own_ids]
        source_trust |= await load_source_trust(self.db, {r.source_id for r in extra})
        designs |= await load_source_designs(self.db, {r.source_id for r in extra})
        return next(
            (c for c, _ in group_rollup_claims([*reads, *extra], entity_id, descendants, source_trust, designs)
             if c.claim_id == claim_id),
            None,
        )
