"""
Deterministic consolidation of a complete extraction (all chunks + gleaning passes merged),
so that the same claim is always encoded the same way and counted once.

Rules (each one fixes a failure mode measured on real extractions):

1. Abbreviations: "fibromyalgia (FM)" in the source makes "fm" / "fms" resolve to
   "fibromyalgia" inside entity slugs.
2. Patient wrappers: "patients-with-fibromyalgia", "fms-patients",
   "elderly-patients-with-fibromyalgia" resolve to the disease entity ("fibromyalgia").
   Extra qualifiers ("elderly", "with comorbid depression") are kept in the relation
   scope under "population", not as a new entity.
3. Disease placement: in effect relations (treats, causes, prevents, increases_risk,
   decreases_risk, associated_with, prevalence_in) a disease given as `population`
   becomes `condition`; a `condition` equal to the `target` is dropped.
4. One claim per relation: a relation listing several members in a single-member role
   group (e.g. treats → target: pain, depression, quality-of-life) is split into one
   relation per member.
5. Symptom reduction: a decreases_risk claim by an intervention whose wording is not
   about probability (risk, odds, incidence…) or less frequent harms is a treats claim.
6. Outcome concepts: an outcome measuring an extracted concept ("pain-intensity" when
   "pain" is extracted) becomes that concept; the measured aspect is kept in
   scope.outcome_measure.
7. De-duplication: relations with the same claim key (type, roles, statement kind,
   polarity, and applicability) are merged; the first occurrence is kept.
"""
from __future__ import annotations

import json
import re
from collections import OrderedDict

from app.utils.outcome_concepts import outcome_base_candidates
from app.llm.schemas import (
    BatchExtractionResponse,
    ExtractedEntity,
    ExtractedRelation,
    ExtractedRole,
)

# decreases_risk is about the probability of an event; a reduction of symptom severity
# by an intervention is a treats claim.
_RISK_WORDING_RE = re.compile(
    r"\b(risk|odds|hazard|incidence|likelihood|likely|occurrence|onset|chance|probability|"
    r"developing|develop|new cases|rate of)\b",
    re.IGNORECASE,
)
# "Constipation was less frequent with tapentadol than with oxycodone" compares harms.
_FEWER_HARMS_WORDING_RE = re.compile(
    r"\b(adverse|side[- ]effects?|less (?:frequent|common)(?:ly)?|"
    r"fewer (?:\w+ )?(?:patients|participants|people|subjects))\b",
    re.IGNORECASE,
)
# Fewer attacks of an episodic condition is a treatment benefit.
_EPISODES_WORDING_RE = re.compile(r"\b(attacks?|episodes?|flares?|migraines?|headache days)\b", re.IGNORECASE)

_ACRONYM_RE = re.compile(r"([A-Za-z][A-Za-z' -]{2,80}?)\s*\(\s*([A-Z][A-Za-z]{1,7})s?\s*\)")
_NON_SLUG_RE = re.compile(r"[^a-z0-9]+")
_CLAIM_SCOPE_FIELDS = frozenset({
    "comparator", "condition", "dosage", "duration", "outcome_measure", "population", "timeframe",
})

# Tokens that only say "the people who have X".
_WRAPPER_TOKENS = {
    "patient", "patients", "individual", "individuals", "people", "person", "persons",
    "subject", "subjects", "participant", "participants", "case", "cases", "population",
    "populations", "sufferers", "with", "diagnosed", "having", "living", "suffering", "from",
    "affected", "by", "who", "have", "had", "the", "a", "an", "of", "in", "and",
}
# Tokens that qualify the population; kept in scope, never part of the disease slug.
_QUALIFIER_TOKENS = {
    "adult", "adults", "older", "elderly", "aged", "young", "younger", "children", "child",
    "adolescent", "adolescents", "pediatric", "paediatric", "women", "woman", "men", "man",
    "female", "male", "females", "males", "pregnant", "postmenopausal", "veterans", "obese",
    "overweight", "hospitalized", "outpatients", "inpatients", "comorbid", "refractory",
    "japanese", "chinese", "korean", "european", "american",
}

OUTCOME_ROLES = {"target", "outcome"}

# Effect-like relation types whose core claim is (agent/condition → target).
_DISEASE_CONTEXT_TYPES = {
    "treats", "causes", "prevents", "increases_risk", "decreases_risk",
    "associated_with", "prevalence_in",
}

# Role groups that may hold a single member (same contract as the validator).
_SINGLE_MEMBER_ROLE_GROUPS: dict[str, tuple[tuple[str, ...], ...]] = {
    "treats": (("target",),),
    "causes": (("target", "outcome"),),
    "prevents": (("target", "outcome"),),
    "increases_risk": (("target", "outcome"),),
    "decreases_risk": (("target", "outcome"),),
    "associated_with": (("target",),),
    "prevalence_in": (("target",),),
    "biomarker_for": (("target", "condition"),),
    "measures": (("target", "outcome", "condition"),),
}


def _slugify(text: str) -> str:
    return _NON_SLUG_RE.sub("-", text.lower()).strip("-")


def claim_scope_key(scope: dict | None) -> str:
    """Keep distinct applicability qualifiers while ignoring evidence annotations."""
    qualifiers = {}
    for key, value in (scope or {}).items():
        if key not in _CLAIM_SCOPE_FIELDS and not key.startswith("subgroup."):
            continue
        if isinstance(value, str):
            value = " ".join(value.casefold().split())
        if value is not None and value != "" and value != [] and value != {}:
            qualifiers[key] = value
    return json.dumps(qualifiers, sort_keys=True, ensure_ascii=False)


def claim_key(relation: ExtractedRelation) -> tuple:
    """Identity of a claim inside one source: what is asserted, not how it is worded."""
    context = relation.evidence_context
    return (
        relation.relation_type,
        tuple(sorted((role.role_type, role.entity_slug) for role in relation.roles)),
        context.statement_kind if context else None,
        context.finding_polarity if context else None,
        claim_scope_key(relation.scope),
    )


def claim_key_from_data(data: dict) -> tuple:
    """claim_key() for a relation stored as JSON (staged_extractions.extraction_data)."""
    context = data.get("evidence_context") or {}
    return (
        data.get("relation_type"),
        tuple(sorted((r.get("role_type"), r.get("entity_slug")) for r in data.get("roles") or [])),
        context.get("statement_kind"),
        context.get("finding_polarity"),
        claim_scope_key(data.get("scope")),
    )


class ExtractionCanonicalizer:
    def finalize(
        self,
        response: BatchExtractionResponse,
        source_text: str | None = None,
    ) -> BatchExtractionResponse:
        entities_by_slug: dict[str, ExtractedEntity] = OrderedDict(
            (entity.slug, entity) for entity in response.entities
        )
        acronyms = self._acronym_map(source_text or "", entities_by_slug)
        aliases, qualifiers = self._wrapper_aliases(entities_by_slug, acronyms)

        entities = [entity for slug, entity in entities_by_slug.items() if slug not in aliases]
        known = {entity.slug: entity for entity in entities}

        relations: list[ExtractedRelation] = []
        for relation in response.relations:
            relations.extend(self._canonicalize_relation(relation, aliases, qualifiers, known))

        deduplicated: OrderedDict[tuple, ExtractedRelation] = OrderedDict()
        for relation in relations:
            deduplicated.setdefault(claim_key(relation), relation)

        return BatchExtractionResponse(entities=entities, relations=list(deduplicated.values()))

    # ------------------------------------------------------------------ entities

    def _acronym_map(self, source_text: str, entities: dict[str, ExtractedEntity]) -> dict[str, str]:
        """'fibromyalgia (FM)' → {'fm': 'fibromyalgia'} when the long form is an entity slug."""
        texts = [source_text] + [entity.text_span for entity in entities.values()]
        acronyms: dict[str, str] = {}
        for text in texts:
            for long_form, acronym in _ACRONYM_RE.findall(text or ""):
                words = _slugify(long_form).split("-")
                # The long form ends right before the parenthesis: try its trailing word runs.
                for start in range(max(0, len(words) - 6), len(words)):
                    candidate = "-".join(words[start:])
                    if candidate in entities:
                        acronyms.setdefault(acronym.lower(), candidate)
                        break
        # Common plural/variant spelling: "fms" for "fm" (fibromyalgia syndrome).
        for acronym, slug in list(acronyms.items()):
            acronyms.setdefault(acronym + "s", slug)
        return acronyms

    def _wrapper_aliases(
        self,
        entities: dict[str, ExtractedEntity],
        acronyms: dict[str, str],
    ) -> tuple[dict[str, str], dict[str, str]]:
        """Map patient-wrapper entities to the disease entity they wrap.

        Returns (alias: wrapper slug → disease slug, qualifier: wrapper slug → source wording).
        """
        disease_slugs = {
            slug for slug, entity in entities.items() if entity.category in {"disease", "symptom"}
        }
        aliases: dict[str, str] = {}
        qualifiers: dict[str, str] = {}
        for slug, entity in entities.items():
            tokens = slug.split("-")
            if not any(token in _WRAPPER_TOKENS for token in tokens) and entity.category != "population":
                continue
            expanded: list[str] = []
            for token in tokens:
                expanded.extend(acronyms.get(token, token).split("-"))
            core = [t for t in expanded if t not in _WRAPPER_TOKENS and t not in _QUALIFIER_TOKENS]
            if not core:
                continue
            target = self._find_disease(core, disease_slugs)
            if target is None or target == slug:
                continue
            aliases[slug] = target
            residual = [t for t in expanded if t in _QUALIFIER_TOKENS]
            extra_core = len(core) > len(target.split("-"))
            if residual or extra_core:
                qualifiers[slug] = entity.text_span.strip()
        return aliases, qualifiers

    def _find_disease(self, core: list[str], disease_slugs: set[str]) -> str | None:
        """Longest known disease slug appearing as a contiguous run of the core tokens."""
        for size in range(len(core), 0, -1):
            for start in range(0, len(core) - size + 1):
                candidate = "-".join(core[start:start + size])
                if candidate in disease_slugs:
                    return candidate
        return None

    # ------------------------------------------------------------------ relations

    def _canonicalize_relation(
        self,
        relation: ExtractedRelation,
        aliases: dict[str, str],
        qualifiers: dict[str, str],
        known: dict[str, ExtractedEntity],
    ) -> list[ExtractedRelation]:
        scope = dict(relation.scope or {})
        roles: list[ExtractedRole] = []
        for role in relation.roles:
            slug = role.entity_slug
            if slug in aliases:
                if slug in qualifiers:
                    scope.setdefault("population", qualifiers[slug])
                slug = aliases[slug]
            role_type = role.role_type
            if role_type in OUTCOME_ROLES and slug not in aliases:
                base = next((c for c in reversed(outcome_base_candidates(slug)) if c in known), None)
                if base:
                    measured = known.get(slug)
                    scope.setdefault(
                        "outcome_measure",
                        (role.source_mention or (measured.text_span if measured else slug.replace("-", " "))).strip(),
                    )
                    slug = base
            entity = known.get(slug)
            if (
                relation.relation_type in _DISEASE_CONTEXT_TYPES
                and role_type == "population"
                and entity is not None
                and entity.category == "disease"
            ):
                role_type = "condition"
            roles.append(role.model_copy(update={"entity_slug": slug, "role_type": role_type}))

        roles = self._drop_duplicate_roles(roles)
        relation_type = self._symptom_reduction_is_treats(relation, roles)
        if relation_type != relation.relation_type:
            relation = relation.model_copy(update={"relation_type": relation_type})
            roles = [
                role.model_copy(update={"role_type": "target"}) if role.role_type == "outcome" else role
                for role in roles
            ]
        variants = self._split_single_member_groups(relation.relation_type, roles)

        canonical: list[ExtractedRelation] = []
        for variant_roles in variants:
            variant_roles = self._drop_condition_equal_to_target(relation.relation_type, variant_roles)
            canonical.append(
                relation.model_copy(update={"roles": variant_roles, "scope": scope or relation.scope})
            )
        return canonical

    def _symptom_reduction_is_treats(self, relation: ExtractedRelation, roles: list[ExtractedRole]) -> str:
        if relation.relation_type != "decreases_risk":
            return relation.relation_type
        role_types = {role.role_type for role in roles}
        if "agent" not in role_types or not role_types & {"target", "outcome"}:
            return relation.relation_type
        wording = f"{relation.text_span} {relation.notes or ''}"
        if _RISK_WORDING_RE.search(wording):
            return relation.relation_type
        if _FEWER_HARMS_WORDING_RE.search(wording) and not _EPISODES_WORDING_RE.search(wording):
            return relation.relation_type
        return "treats"

    def _drop_duplicate_roles(self, roles: list[ExtractedRole]) -> list[ExtractedRole]:
        seen: set[tuple[str, str]] = set()
        unique: list[ExtractedRole] = []
        for role in roles:
            key = (role.role_type, role.entity_slug)
            if key not in seen:
                seen.add(key)
                unique.append(role)
        return unique

    def _split_single_member_groups(
        self,
        relation_type: str,
        roles: list[ExtractedRole],
    ) -> list[list[ExtractedRole]]:
        variants = [roles]
        for group in _SINGLE_MEMBER_ROLE_GROUPS.get(relation_type, ()):
            next_variants: list[list[ExtractedRole]] = []
            for variant in variants:
                members = [role for role in variant if role.role_type in group]
                if len(members) <= 1:
                    next_variants.append(variant)
                    continue
                others = [role for role in variant if role.role_type not in group]
                next_variants.extend([*others, member] for member in members)
            variants = next_variants
        return variants

    def _drop_condition_equal_to_target(
        self,
        relation_type: str,
        roles: list[ExtractedRole],
    ) -> list[ExtractedRole]:
        if relation_type not in _DISEASE_CONTEXT_TYPES:
            return roles
        targets = {role.entity_slug for role in roles if role.role_type in {"target", "outcome"}}
        cleaned = [
            role for role in roles
            if not (role.role_type in {"condition", "population"} and role.entity_slug in targets)
        ]
        # Never remove the last associate of an association / prevalence claim.
        return cleaned if len({r.role_type for r in cleaned}) >= 2 else roles
