"""Explainability for claim inferences: why a claim has its score."""
from typing import List, Optional
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.relation_repo import RelationSelection
from app.schemas.common_types import ScopeFilter
from app.schemas.explanation import (
    ConfidenceFactor,
    ContradictionDetail,
    ExplanationRead,
    SourceContribution,
    SummaryData,
)
from app.schemas.inference import ClaimInference
from app.services.inference.claims import Claim, ClaimEvidence, statement_kind
from app.services.inference.read_models import attach_display_names
from app.services.inference_service import InferenceService
from app.services.source_service import SourceService
from app.utils.errors import SourceNotFoundException



def _assertion_text(relation) -> str | None:
    """The assertion recorded from the source, shown as the supporting statement."""
    text = (relation.evidence_context or {}).get("assertion_text")
    return text.strip() or None if isinstance(text, str) else None

class ExplanationService:
    """Generates the explanation of one claim: summary, confidence factors,
    contradictions and the chain of sources behind the score."""

    def __init__(
        self,
        db: AsyncSession,
        inference_service: Optional[InferenceService] = None,
        source_service: Optional[SourceService] = None,
    ):
        self.db = db
        shared_source_service = source_service or SourceService(db)
        self.source_service = shared_source_service
        self.inference_service = inference_service or InferenceService(
            db,
            source_service=shared_source_service,
        )

    async def explain_claim(
        self,
        entity_id: UUID,
        claim_id: str,
        scope_filter: Optional[ScopeFilter] = None,
        *,
        selection: RelationSelection | None = None,
    ) -> ExplanationRead:
        """
        Raises:
            ValueError: If the entity takes part in no claim with this id
        """
        claim = await self.inference_service.get_claim(
            entity_id, claim_id, scope_filter, selection=selection
        )
        if claim is None:
            # A merge changed the id: serve the current claim; its claim_id tells the caller.
            current = await self.inference_service.current_claim_id(entity_id, claim_id, scope_filter)
            if current is not None:
                claim = await self.inference_service.get_claim(entity_id, current, scope_filter)
        if claim is None:
            raise ValueError(f"Claim '{claim_id}' not found for this entity")

        inference = claim.to_inference()
        await attach_display_names(self.db, [inference])
        source_chain = await self._build_source_chain(claim)
        return ExplanationRead(
            entity_id=entity_id,
            claim=inference,
            score=inference.score,
            confidence=inference.confidence,
            disagreement=inference.disagreement,
            summary=self._summary(inference),
            confidence_factors=self._confidence_factors(inference, claim.evidence),
            contradictions=self._contradictions(inference, source_chain),
            source_chain=source_chain,
            scope_filter=scope_filter,
        )

    def _summary(self, inference: ClaimInference) -> SummaryData:
        """Structured summary; the frontend composes the prose with i18n."""
        score = inference.score
        if score is None:
            direction = "none"
        elif score > 0.5:
            direction = "strong_positive"
        elif score > 0.0:
            direction = "weak_positive"
        elif score == 0.0:
            direction = "neutral"
        elif score > -0.5:
            direction = "weak_negative"
        else:
            direction = "strong_negative"

        if inference.confidence > 0.8:
            confidence_level = "high"
        elif inference.confidence > 0.5:
            confidence_level = "moderate"
        else:
            confidence_level = "low"

        if inference.disagreement > 0.5:
            disagreement_level = "significant"
        elif inference.disagreement > 0.2:
            disagreement_level = "some"
        else:
            disagreement_level = "none"

        return SummaryData(
            source_count=inference.source_count,
            score=score,
            direction=direction,
            confidence_level=confidence_level,
            confidence_pct=round(inference.confidence * 100),
            disagreement_level=disagreement_level,
            claim_kind=inference.kind,
        )

    def _confidence_factors(
        self,
        inference: ClaimInference,
        evidence: List[ClaimEvidence],
    ) -> List[ConfidenceFactor]:
        factors = [
            ConfidenceFactor(
                factor="Coverage",
                value=inference.coverage,
                explanation=(
                    f"Sum of evidence weights of {inference.finding_count} findings from "
                    f"{inference.source_count} sources (weight = source trust × relation confidence)"
                ),
            ),
            ConfidenceFactor(
                factor="Confidence",
                value=inference.confidence,
                explanation="1 - exp(-coverage): grows with the amount of weighted evidence",
            ),
        ]
        if inference.disagreement > 0:
            factors.append(
                ConfidenceFactor(
                    factor="Disagreement",
                    value=inference.disagreement,
                    explanation="Share of the evidence that cancels out (0 = all findings agree)",
                )
            )
        findings = [e for e in evidence if e.is_finding]
        if findings:
            trusts = {e.relation.source_id: e.source_trust for e in findings}
            factors.append(
                ConfidenceFactor(
                    factor="Average Source Trust",
                    value=sum(trusts.values()) / len(trusts),
                    explanation=f"Average trust level of the {len(trusts)} sources reporting findings",
                )
            )
        if inference.lead_source_id:
            set_aside = inference.set_aside_agreeing + inference.set_aside_disagreeing
            later = inference.counted_studies - 1
            factors.append(
                ConfidenceFactor(
                    factor="Review overlap",
                    value=float(inference.review_count),
                    explanation=(
                        f"Reviews pool largely the same trials: the {inference.review_count} review(s) make one "
                        f"vote, weighted by the method and size each reports ({inference.reviews_agreeing} on the "
                        f"side of the pooled position, {inference.reviews_disagreeing} neutral or against); "
                        f"{later} later stud{'y' if later == 1 else 'ies'} vote on their own; "
                        f"{set_aside} earlier stud{'y' if set_aside == 1 else 'ies'} set aside as covered by the reviews"
                        + (". The reviews diverge: the pooled vote counts as mixed" if inference.contested else "")
                    ),
                )
            )
        if inference.context_count:
            factors.append(
                ConfidenceFactor(
                    factor="Context statements",
                    value=float(inference.context_count),
                    explanation="Background, methodology or hypothesis statements: shown, not counted",
                )
            )
        return factors

    def _contradictions(
        self,
        inference: ClaimInference,
        source_chain: List[SourceContribution],
    ) -> Optional[ContradictionDetail]:
        if inference.disagreement < 0.1:
            return None
        findings = [s for s in source_chain if s.statement_kind == "finding"]
        return ContradictionDetail(
            supporting_sources=[s for s in findings if s.relation_direction == "supports"],
            contradicting_sources=[s for s in findings if s.relation_direction == "contradicts"],
            disagreement_score=inference.disagreement,
        )

    async def _build_source_chain(self, claim: Claim) -> List[SourceContribution]:
        """Every relation behind the claim with its source and its share of the score."""
        weights = claim.effective_weights()
        total_weight = sum(weights.values())
        # Resolve all current, confirmed sources once. Preserve evidence order and
        # the same error as get() if a source disappeared or is no longer public.
        ids = {e.relation.source_id for e in claim.evidence}
        sources = {source.id: source for source in await self.source_service.get_many(ids)}
        chain: List[SourceContribution] = []
        for evidence in claim.evidence:
            relation = evidence.relation
            source = sources.get(relation.source_id)
            if source is None:
                raise SourceNotFoundException(source_id=str(relation.source_id))
            chain.append(
                SourceContribution(
                    source_id=source.id,
                    source_title=source.title or "Unknown",
                    source_authors=source.authors or [],
                    source_year=source.year,
                    source_kind=source.kind or "unknown",
                    source_trust=evidence.source_trust,
                    source_url=source.url or "#",
                    relation_id=relation.id,
                    relation_kind=relation.kind or "unknown",
                    relation_direction=evidence.direction,
                    relation_confidence=relation.confidence if relation.confidence is not None else 0.0,
                    relation_scope=relation.scope,
                    relation_assertion=_assertion_text(relation),
                    relation_notes=relation.notes,
                    statement_kind=statement_kind(relation),
                    within_group=evidence.within_group,
                    evidence_weight=weights[relation.id],
                    contribution_percentage=(weights[relation.id] / total_weight * 100) if total_weight > 0 else 0.0,
                )
            )
        chain.sort(key=lambda s: (s.contribution_percentage, s.relation_confidence), reverse=True)
        return chain
