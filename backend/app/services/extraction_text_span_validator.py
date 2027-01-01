"""
Text span validator for LLM-extracted knowledge.

Verifies that extracted entities and relations are genuinely
grounded in the source document, preventing hallucinations.

Validation strategies:
1. Text span verification - Exact substring matching
2. Fuzzy matching - Handling minor variations (punctuation, whitespace)
3. Confidence scoring - Degrade confidence for questionable extractions
"""
import re
from dataclasses import dataclass, replace
from typing import Literal

from app.services.extraction_comparator_attribution import (
    COMPARATOR_ATTRIBUTION_CONFIDENCE,
    COMPARATOR_ATTRIBUTION_SCORE,
    comparator_attribution_flag,
)
from app.llm.schemas import (
    ExtractedEntity,
    ExtractedRelation,
    ExtractedRole,
    get_missing_required_relation_roles,
)

ValidationLevel = Literal["strict", "moderate", "lenient"]

_CONTEXTUAL_ENTITY_PREFIXES = (
    "dose-",
    "dosage-",
    "duration-",
    "timeframe-",
    "participants-",
    "participant-count-",
    "sample-size-",
    "study-design-",
)

_SINGLE_MEMBER_ROLE_GROUP_LIMITS: dict[str, tuple[tuple[str, ...], ...]] = {
    "treats": (("target",),),
    "causes": (("target", "outcome"),),
    "prevents": (("target", "outcome"),),
    "increases_risk": (("target", "outcome"),),
    "decreases_risk": (("target", "outcome"),),
    "associated_with": (("target",),),
    "prevalence_in": (("target",),),
    "biomarker_for": (("target", "condition"),),
    "measures": (("target", "outcome", "condition"),),
    "affects_population": (("population",), ("condition", "target")),
}


# Wording by which a result sentence refers to the intervention without naming it.
_AGENT_REFERENCE_RE = re.compile(
    r"\b(between (the )?groups|both groups|(the |this )?(intervention|treatment|experimental|active|"
    r"study) (group|arm)s?|the intervention|the treatment|this treatment|this intervention|"
    r"the combination|the therapy|this therapy|the program(me)?|the drug|the active drug)\b",
    re.IGNORECASE,
)

_UNICODE_SPACES_RE = re.compile(r"[\s\u00a0\u2000-\u200b\u202f\u205f\u3000]+")
_UNICODE_DASHES_RE = re.compile(r"[\u2010-\u2015\u2212\ufe63\uff0d]")


def _canonical_typography(text: str) -> str:
    """Collapse every kind of space to one plain space and every dash/minus to '-'."""
    return _UNICODE_SPACES_RE.sub(" ", _UNICODE_DASHES_RE.sub("-", text)).strip()


# Qualifiers outside the claim's identity: when the source never names them they are
# dropped from the relation instead of rejecting it.
DROPPABLE_QUALIFIER_ROLES = {"population"}

# The study design wording has no equivalent in StudyDesign: a person decides what it is.
UNRECOGNISED_DESIGN_FLAG = "unrecognised_study_design"


@dataclass
class ValidationResult:
    """
    Result of validating a single extraction against source text.

    Attributes:
        is_valid: Whether the extraction passes validation
        confidence_adjustment: Multiplier to apply to original confidence (0.0-1.0)
        validation_score: Overall validation score (0.0-1.0, higher is better)
        flags: List of validation issues found
        matched_span: The actual text span found in source (if any)
    """
    is_valid: bool
    confidence_adjustment: float  # 0.0 (reject) to 1.0 (no change)
    validation_score: float  # 0.0 (failed all checks) to 1.0 (passed all checks)
    flags: list[str]
    matched_span: str | None = None


class TextSpanValidator:
    """
    Validates that extracted text spans actually exist in the source document.

    Prevents LLM from hallucinating facts by ensuring all extractions
    are grounded in actual source text.
    """

    def __init__(
        self,
        validation_level: ValidationLevel = "moderate",
        min_exact_match_length: int = 10,
        allow_fuzzy_match: bool = True,
        fuzzy_threshold: float = 0.8,
    ):
        self.validation_level = validation_level
        self.min_exact_match_length = min_exact_match_length
        self.allow_fuzzy_match = allow_fuzzy_match
        self.fuzzy_threshold = fuzzy_threshold

    def validate_entity(self, entity: ExtractedEntity, source_text: str) -> ValidationResult:
        """Validate that an extracted entity's text span exists in source."""
        if not entity.text_span or len(entity.text_span.strip()) < 3:
            return ValidationResult(
                is_valid=False,
                confidence_adjustment=0.0,
                validation_score=0.0,
                flags=["text_span_too_short"],
                matched_span=None,
            )

        exact_match = self._find_exact_match(entity.text_span, source_text)
        if exact_match:
            return ValidationResult(
                is_valid=True,
                confidence_adjustment=1.0,
                validation_score=1.0,
                flags=[],
                matched_span=exact_match,
            )

        if self.allow_fuzzy_match:
            fuzzy_match, similarity = self._find_fuzzy_match(entity.text_span, source_text)
            if fuzzy_match and similarity >= self.fuzzy_threshold:
                return ValidationResult(
                    is_valid=True,
                    confidence_adjustment=0.9 * similarity,
                    validation_score=similarity,
                    flags=["fuzzy_match"],
                    matched_span=fuzzy_match,
                )

        if self.validation_level == "strict":
            return ValidationResult(
                is_valid=False,
                confidence_adjustment=0.0,
                validation_score=0.0,
                flags=["text_span_not_found", "possible_hallucination"],
                matched_span=None,
            )
        elif self.validation_level == "moderate":
            return ValidationResult(
                is_valid=True,
                confidence_adjustment=0.5,
                validation_score=0.3,
                flags=["text_span_not_found", "confidence_degraded"],
                matched_span=None,
            )
        else:  # lenient
            return ValidationResult(
                is_valid=True,
                confidence_adjustment=0.7,
                validation_score=0.5,
                flags=["text_span_not_verified"],
                matched_span=None,
            )

    def validate_relation(
        self,
        relation: ExtractedRelation,
        source_text: str,
        *,
        entity_lookup: dict[str, ExtractedEntity] | None = None,
    ) -> ValidationResult:
        """
        Validate a relation against its source, and flag a study design that was not understood.

        The flag leaves the score alone (the passage is grounded) but keeps the relation out
        of auto-commit.
        """
        result = self._validate_relation_span(relation, source_text, entity_lookup=entity_lookup)
        context = relation.evidence_context
        if context and context.study_design_unrecognised:
            return replace(result, flags=[*result.flags, UNRECOGNISED_DESIGN_FLAG])
        return result

    def _validate_relation_span(
        self,
        relation: ExtractedRelation,
        source_text: str,
        *,
        entity_lookup: dict[str, ExtractedEntity] | None = None,
    ) -> ValidationResult:
        """
        Validate that an extracted relation's text span exists in source.

        Relations are held to higher standards than entities because they
        make factual statements about relationships.
        """
        structural_result = self._validate_relation_structure(relation)
        if structural_result is not None:
            return structural_result

        if not relation.text_span or len(relation.text_span.strip()) < self.min_exact_match_length:
            return ValidationResult(
                is_valid=False,
                confidence_adjustment=0.0,
                validation_score=0.0,
                flags=["text_span_too_short_for_relation"],
                matched_span=None,
            )

        exact_match = self._find_exact_match(relation.text_span, source_text)
        if exact_match:
            grounding_result = self._validate_relation_role_grounding(
                relation,
                exact_match,
                entity_lookup or {},
                source_text,
            )
            if grounding_result is not None:
                return grounding_result
            attribution_flag = comparator_attribution_flag(relation, exact_match, entity_lookup)
            return ValidationResult(
                is_valid=True,
                confidence_adjustment=COMPARATOR_ATTRIBUTION_CONFIDENCE if attribution_flag else 1.0,
                validation_score=COMPARATOR_ATTRIBUTION_SCORE if attribution_flag else 1.0,
                flags=[attribution_flag] if attribution_flag else [],
                matched_span=exact_match,
            )

        if self.allow_fuzzy_match:
            fuzzy_match, similarity = self._find_fuzzy_match(relation.text_span, source_text)
            if fuzzy_match and similarity >= max(self.fuzzy_threshold, 0.85):
                grounding_result = self._validate_relation_role_grounding(
                    relation,
                    fuzzy_match,
                    entity_lookup or {},
                    source_text,
                )
                if grounding_result is not None:
                    return grounding_result
                attribution_flag = comparator_attribution_flag(relation, fuzzy_match, entity_lookup)
                return ValidationResult(
                    is_valid=True,
                    confidence_adjustment=0.9 * similarity,
                    validation_score=min(similarity, COMPARATOR_ATTRIBUTION_SCORE) if attribution_flag else similarity,
                    flags=["fuzzy_match", attribution_flag] if attribution_flag else ["fuzzy_match"],
                    matched_span=fuzzy_match,
                )

        if self.validation_level == "strict":
            return ValidationResult(
                is_valid=False,
                confidence_adjustment=0.0,
                validation_score=0.0,
                flags=["relation_text_span_not_found", "possible_hallucination"],
                matched_span=None,
            )
        return ValidationResult(
            is_valid=True,
            confidence_adjustment=0.3,
            validation_score=0.2,
            flags=["relation_text_span_not_found", "high_confidence_degradation"],
            matched_span=None,
        )

    def _validate_relation_structure(self, relation: ExtractedRelation) -> ValidationResult | None:
        missing_role_groups = get_missing_required_relation_roles(
            relation.relation_type,
            [role.role_type for role in relation.roles],
        )
        contextual_core_role_flags = self._find_contextual_core_role_flags(relation)
        cardinality_flags = self._find_invalid_role_group_cardinality_flags(relation)
        if missing_role_groups:
            missing_flags = [
                f"missing_core_role:{'|'.join(role_group)}"
                for role_group in missing_role_groups
            ]
            return ValidationResult(
                is_valid=False,
                confidence_adjustment=0.0,
                validation_score=0.0,
                flags=["missing_required_relation_roles", *missing_flags, *contextual_core_role_flags],
                matched_span=None,
            )

        if cardinality_flags:
            return ValidationResult(
                is_valid=False,
                confidence_adjustment=0.0,
                validation_score=0.0,
                flags=["invalid_relation_shape", *cardinality_flags],
                matched_span=None,
            )

        if contextual_core_role_flags:
            return ValidationResult(
                is_valid=False,
                confidence_adjustment=0.0,
                validation_score=0.0,
                flags=["invalid_contextual_core_role", *contextual_core_role_flags],
                matched_span=None,
            )

        return None

    def _validate_relation_role_grounding(
        self,
        relation: ExtractedRelation,
        local_span: str,
        entity_lookup: dict[str, ExtractedEntity],
        source_text: str | None = None,
    ) -> ValidationResult | None:
        if not entity_lookup:
            return None

        ungrounded_flags = self._find_ungrounded_role_flags(
            relation,
            local_span,
            entity_lookup,
            source_text,
        )
        if not ungrounded_flags:
            return None

        return ValidationResult(
            is_valid=False,
            confidence_adjustment=0.0,
            validation_score=0.0,
            flags=["relation_role_not_grounded_locally", *ungrounded_flags],
            matched_span=local_span,
        )

    def _find_contextual_core_role_flags(self, relation: ExtractedRelation) -> list[str]:
        invalid_flags: list[str] = []
        missing_role_groups = get_missing_required_relation_roles(
            relation.relation_type,
            [role.role_type for role in relation.roles],
        )
        missing_roles = {role_type for role_group in missing_role_groups for role_type in role_group}

        required_role_types = {
            role_type
            for role_group in get_missing_required_relation_roles(
                relation.relation_type,
                [],
            )
            for role_type in role_group
        }

        for role in relation.roles:
            if role.role_type not in required_role_types or role.role_type in missing_roles:
                continue
            if role.entity_slug.startswith(_CONTEXTUAL_ENTITY_PREFIXES):
                invalid_flags.append(
                    f"invalid_contextual_core_role:{role.role_type}:{role.entity_slug}"
                )

        return invalid_flags

    def _find_invalid_role_group_cardinality_flags(
        self,
        relation: ExtractedRelation,
    ) -> list[str]:
        invalid_flags: list[str] = []
        limited_groups = _SINGLE_MEMBER_ROLE_GROUP_LIMITS.get(relation.relation_type, ())

        for role_group in limited_groups:
            member_count = sum(
                1 for role in relation.roles if role.role_type in role_group
            )
            if member_count > 1:
                invalid_flags.append(
                    f"too_many_role_group_members:{'|'.join(role_group)}:{member_count}"
                )

        return invalid_flags

    def _find_ungrounded_role_flags(
        self,
        relation: ExtractedRelation,
        local_span: str,
        entity_lookup: dict[str, ExtractedEntity],
        source_text: str | None = None,
    ) -> list[str]:
        """Core participants (the role groups the relation type requires) must be named in
        the claim span itself. Contextual participants (population, comparator, the disease
        in a treatment claim…) only need to appear somewhere in the source: an abstract
        names the studied population once, not in every result sentence."""
        invalid_flags: list[str] = []
        invented: list[ExtractedRole] = []
        core_role_types = {
            role_type
            for role_group in get_missing_required_relation_roles(relation.relation_type, [])
            for role_type in role_group
        }

        for role in relation.roles:
            entity = entity_lookup.get(role.entity_slug)
            candidate_mentions = self._candidate_mentions_for_role(role, entity)
            search_text = (
                local_span
                if role.role_type in core_role_types or not source_text
                else source_text
            )

            if any(
                self._span_mentions_candidate(search_text, candidate)
                for candidate in candidate_mentions
                if candidate
            ):
                continue
            if self._agent_named_by_reference(role, local_span, source_text, candidate_mentions, entity_lookup):
                continue

            if role.role_type in DROPPABLE_QUALIFIER_ROLES and source_text:
                invented.append(role)
                continue
            invalid_flags.append(
                f"ungrounded_relation_role:{role.role_type}:{role.entity_slug}"
            )

        if invented:
            # A population the source never names was invented by the model. It only
            # qualifies the claim, so drop it and judge the claim on what the text supports.
            relation.roles = [role for role in relation.roles if role not in invented]
        return invalid_flags

    def _agent_named_by_reference(
        self,
        role: ExtractedRole,
        local_span: str,
        source_text: str | None,
        candidate_mentions: list[str],
        entity_lookup: dict[str, ExtractedEntity],
    ) -> bool:
        """Accept an intervention the claim refers to without naming it ("no difference
        between groups"), only when that is unambiguous: the span uses such a reference,
        the source names the intervention, and the source has a single intervention."""
        if role.role_type != "agent" or not source_text:
            return False
        if not _AGENT_REFERENCE_RE.search(local_span):
            return False
        if not any(self._span_mentions_candidate(source_text, c) for c in candidate_mentions if c):
            return False
        interventions = [e for e in entity_lookup.values() if e.category in {"drug", "treatment"}]
        return len(interventions) == 1

    def _candidate_mentions_for_role(
        self,
        role: ExtractedRole,
        entity: ExtractedEntity | None,
    ) -> list[str]:
        candidates: list[str] = []

        if role.source_mention and role.source_mention.strip():
            candidates.append(role.source_mention.strip())

        if entity and entity.text_span.strip():
            text_span = entity.text_span.strip()
            candidates.append(text_span)

            stripped_parenthetical = re.sub(r"\s*\([^)]*\)", "", text_span).strip()
            if stripped_parenthetical and stripped_parenthetical != text_span:
                candidates.append(stripped_parenthetical)

            for match in re.finditer(r"\(([^)]+)\)", text_span):
                inner = match.group(1).strip()
                if inner:
                    candidates.append(inner)

        candidates.append(role.entity_slug.replace("-", " "))

        deduped: list[str] = []
        seen: set[str] = set()
        for candidate in candidates:
            normalized = candidate.strip().lower()
            if not normalized or normalized in seen:
                continue
            seen.add(normalized)
            deduped.append(candidate.strip())

        return deduped

    def _span_mentions_candidate(self, local_span: str, candidate: str) -> bool:
        exact_match = self._find_exact_match(candidate, local_span)
        if exact_match:
            return True

        fuzzy_match, similarity = self._find_fuzzy_match(candidate, local_span)
        return bool(fuzzy_match and similarity >= self.fuzzy_threshold)

    # -------------------------------------------------------------------------
    # Internal matching helpers
    # -------------------------------------------------------------------------

    def _find_exact_match(self, text_span: str, source_text: str) -> str | None:
        """Return the matched substring from source if found (case-insensitive), else None."""
        text_span_clean = text_span.strip()
        if text_span_clean in source_text:
            return text_span_clean

        source_lower = source_text.lower()
        span_lower = text_span_clean.lower()
        if span_lower in source_lower:
            idx = source_lower.index(span_lower)
            return source_text[idx : idx + len(text_span_clean)]

        # Same characters, different typography: abstracts use thin / non-breaking spaces
        # and typographic dashes that LLMs copy back as plain ones.
        canonical_source = _canonical_typography(source_text).lower()
        canonical_span = _canonical_typography(text_span_clean).lower()
        if canonical_span and canonical_span in canonical_source:
            idx = canonical_source.index(canonical_span)
            return _canonical_typography(source_text)[idx : idx + len(canonical_span)]

        return None

    def _find_fuzzy_match(self, text_span: str, source_text: str) -> tuple[str | None, float]:
        """Find a fuzzy match allowing for minor whitespace/punctuation variations."""
        normalized_span = self._normalize_text(text_span)
        best_match = None
        best_similarity = 0.0

        for sentence in self._split_into_sentences(source_text):
            normalized_sentence = self._normalize_text(sentence)
            if normalized_span in normalized_sentence:
                similarity = self._calculate_similarity(normalized_span, normalized_sentence)
                if similarity > best_similarity:
                    best_similarity = similarity
                    best_match = sentence.strip()

        return (best_match, best_similarity) if best_similarity > 0 else (None, 0.0)

    def _normalize_text(self, text: str) -> str:
        """Lowercase, collapse whitespace, remove common punctuation."""
        text = text.lower()
        text = re.sub(r"\s+", " ", text)
        text = text.replace(",", "").replace(".", "").replace(";", "")
        text = text.replace("(", "").replace(")", "").replace('"', "").replace("'", "")
        return text.strip()

    def _split_into_sentences(self, text: str) -> list[str]:
        """Split text into sentences on . ! ? followed by a capital letter."""
        sentences = re.split(r"[.!?]\s+(?=[A-Z])", text)
        return [s.strip() for s in sentences if len(s.strip()) > 10]

    def _calculate_similarity(self, text1: str, text2: str) -> float:
        """Jaccard word-overlap similarity between two normalized strings."""
        words1 = set(text1.split())
        words2 = set(text2.split())
        if not words1 or not words2:
            return 0.0
        intersection = len(words1 & words2)
        union = len(words1 | words2)
        return intersection / union if union > 0 else 0.0
