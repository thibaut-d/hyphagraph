"""Detect a result sentence whose effect belongs to the comparator, not to the agent.

A sentence such as "baclofen abolished nicotine-induced antinociceptive effects"
describes what the comparator product did. Read as a statement about the agent, it
reverses the finding: the plain reading becomes "nicotine does not produce
antinociception", while the source says the opposite. Four findings of PMID 24886886
and three of PMID 23358238 were stored that way and had to be recoded by hand.

The rule here flags that sentence shape so the relation is reviewed by a person
instead of being committed automatically. It never rejects the relation and never
changes its polarity: the direction stays whatever was extracted, and a human decides.
"""
import re

# The sentence ties the effect to the agent: "THC-induced amnesia", "produced by acute
# THC", "the effects of chronic THC". Only then can a second product be said to act on
# that effect. Up to two words may stand between the link and the agent's name, which is
# how doses and regimens are written ("effects of chronic THC", "induced by 5 mg/kg
# morphine").
_LEAD_IN = r"(?:[\w./-]+\s+){0,2}"
_AGENT_OWNED_EFFECT_TEMPLATES = (
    r"{name}[\u2010-\u2015\u2212-]\s*(induced|evoked|mediated|related|triggered)",
    r"(induced|evoked|mediated|triggered|produced|caused)\s+(by|with)\s+" + _LEAD_IN + r"{name}\b",
    r"\b(effects?|action|response)\s+of\s+" + _LEAD_IN + r"{name}\b",
)

# What a second product is said to do to that effect, in either direction.
_MODULATION_RE = re.compile(
    r"\b("
    r"prevent|abolish|block|blocked|blockade|attenuat|revers|suppress|counteract|"
    r"antagoni[sz]|inhibit|eliminat|potentiat|enhanc|augment|restor|rescu|"
    r"did\s+not\s+(modify|alter|affect|change)|without\s+(modifying|altering|affecting)"
    r")\w*",
    re.IGNORECASE,
)

# A comparator that cannot act on anything by itself: naming it proves nothing.
_INERT_COMPARATOR_RE = re.compile(
    r"^(placebo|sham|vehicle|saline|control|controls|no treatment|untreated|usual care|"
    r"standard care|waiting list|baseline|before treatment|wild[\u2010-\u2015\u2212-]?type)\b",
    re.IGNORECASE,
)

COMPARATOR_ATTRIBUTION_FLAG = "effect_may_belong_to_comparator"

# Kept above the rejection range and below the auto-commit threshold (0.9), so the
# relation reaches the review queue with its confidence barely touched.
COMPARATOR_ATTRIBUTION_SCORE = 0.8
COMPARATOR_ATTRIBUTION_CONFIDENCE = 0.9

# Beyond this length an entity's own span is a sentence, not a name worth matching on.
_ENTITY_SPAN_AS_NAME_LIMIT = 60

_AGENT_ROLE_TYPES = {"agent", "intervention", "exposure"}
_COMPARATOR_ROLE_TYPES = {"comparator", "control_group", "control"}
_WORD_RE = re.compile(r"[a-z0-9]+")
_STOP_WORDS = {
    "the", "a", "an", "and", "or", "of", "with", "without", "versus", "vs", "than",
    "group", "groups", "arm", "arms", "mice", "rats", "animals", "patients", "alone",
    "treated", "treatment", "given", "receiving", "pretreatment", "pretreated", "dose",
    "doses", "mg", "kg", "high", "low", "plus", "after", "before", "same", "only",
    "rat", "rats", "dog", "dogs", "cat", "cats", "day", "days", "week", "weeks", "per",
    "its", "has", "was", "not", "but", "age", "aged", "one", "two", "ten",
}


def _terms(*values: str | None) -> list[str]:
    """Words worth looking for in the sentence, longest first."""
    words: set[str] = set()
    for value in values:
        if not value:
            continue
        for word in _WORD_RE.findall(value.replace("-", " ").lower()):
            # Three letters are kept so an acronym the source uses ("THC", "CBD") counts.
            if len(word) >= 3 and word not in _STOP_WORDS:
                words.add(word)
    return sorted(words, key=len, reverse=True)


def _names_agent_owned_effect(span: str, agent_terms: list[str]) -> bool:
    for term in agent_terms:
        name = re.escape(term)
        for template in _AGENT_OWNED_EFFECT_TEMPLATES:
            # replace, not format: the templates carry their own {0,2} repetition braces.
            if re.search(template.replace("{name}", name), span, re.IGNORECASE):
                return True
    return False


def comparator_attribution_flag(relation, span: str, entity_lookup: dict | None = None) -> str | None:
    """Return the flag when the sentence credits the effect to the comparator.

    All three must hold, so an ordinary placebo-controlled result is never flagged:
    the comparator is a product that could act (not placebo, sham or usual care) and
    is named in the sentence; the sentence ties the effect to the agent; and it says
    something was prevented, abolished, enhanced or left unchanged.

    The agent is recognized by its slug, by the mention recorded on its role, and by the
    short span of its own entity, since a source usually writes "THC" where the graph
    holds "tetrahydrocannabinol".
    """
    context = getattr(relation, "evidence_context", None)
    span = " ".join(part for part in (span, getattr(context, "assertion_text", None)) if part)
    if not span:
        return None

    scope = relation.scope if isinstance(getattr(relation, "scope", None), dict) else {}
    comparator_texts = [scope.get("comparator")]
    agent_values: list[str | None] = []
    for role in relation.roles or []:
        if role.role_type in _COMPARATOR_ROLE_TYPES:
            comparator_texts += [role.entity_slug, role.source_mention]
        elif role.role_type in _AGENT_ROLE_TYPES:
            agent_values += [role.entity_slug, role.source_mention]
            entity = (entity_lookup or {}).get(role.entity_slug)
            entity_span = getattr(entity, "text_span", None)
            if entity_span and len(entity_span) <= _ENTITY_SPAN_AS_NAME_LIMIT:
                agent_values.append(entity_span)

    comparator_texts = [text for text in comparator_texts if text]
    if not comparator_texts or all(_INERT_COMPARATOR_RE.match(text.strip()) for text in comparator_texts):
        return None

    comparator_terms = _terms(*comparator_texts)
    agent_terms = _terms(*agent_values)
    if not comparator_terms or not agent_terms:
        return None

    # A word shared with the agent (the comparator is often "agent + blocker") says
    # nothing about a second product being named.
    agent_set = set(agent_terms)
    if not any(term in span.lower() for term in comparator_terms if term not in agent_set):
        return None

    if not _names_agent_owned_effect(span, agent_terms):
        return None
    if not _MODULATION_RE.search(span):
        return None
    return COMPARATOR_ATTRIBUTION_FLAG
