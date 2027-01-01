"""
Find the concepts a question names, from the recorded names only.

No language model: the same question always gives the same concepts, and the answer says
which words it used and which it did not.
"""
import asyncio
import difflib
import re
from collections import Counter
from dataclasses import dataclass, field
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entity import Entity
from app.models.entity_revision import EntityRevision
from app.models.entity_term import EntityTerm
from app.schemas.agent import AgentConcept, AmbiguousTerm, Recognition
from app.services.inference.response_cache import graph_stamp
from app.services.query_predicates import canonical_entity_predicate
from app.utils.text_match import plain

MAX_WORDS = 8
ACRONYM_LENGTH = 4
NEARBY_CUTOFF = 0.8
NEARBY_WORDS = 5  # each one is compared with every recorded name

_WORD = re.compile(r"[^\W_]+")
# "concept:back-pain" designates one entity by its slug, for the links that settle an ambiguity.
_TOKEN = re.compile(r"concept:[\w-]+|[^\W_]+")
_EXACT = "concept:"

# Words that carry no subject. Everything else that names nothing is reported to the reader.
STOP_WORDS = frozenset("""
a about all also am an and any are as at be been but by can could did do does for from had has
have he her his how i if in into is it its let may me might more most much my no not of on or our
she should so some than that the their them then there these they this those to too us was we were
what when where which who whom whose why will with would you your
ai aider aide au aux avec avoir c ce cela ces cet cette ceux chez comme comment d dans de des dis
dit dois doit donc dont du elle elles en entre est et etait ete etes etre eu eux fait faire faut il
ils j je l la le les leur leurs lui m ma mais me mes moi mon n ne ni nos notre nous on ont ou par
pas peu peut peuvent plus pour pourquoi qu quand que quel quelle quelles quels qui quoi s sa sait
sans savoir se ses si soi son sont sur t ta te tes toi ton tous tout toute toutes tres tu un une
vers vos votre vous y
""".split())


@dataclass
class _Index:
    """Recorded names, in comparable form, and what they designate."""
    names: dict[str, set[UUID]] = field(default_factory=dict)
    acronyms: dict[str, set[UUID]] = field(default_factory=dict)  # short capitals: "AS"
    slugs: dict[UUID, str] = field(default_factory=dict)
    by_slug: dict[str, UUID] = field(default_factory=dict)
    display: dict[UUID, dict[str | None, str]] = field(default_factory=dict)

    def concept(self, entity_id: UUID, lang: str, matched: str) -> AgentConcept:
        names = self.display.get(entity_id, {})
        slug = self.slugs[entity_id]
        name = names.get(lang) or names.get("en") or names.get(None) or slug.replace("-", " ")
        return AgentConcept(entity_id=entity_id, slug=slug, name=name, matched=matched)


_cached: tuple[int, _Index] | None = None
_LOADING = asyncio.Lock()


def _key(text: str) -> str:
    return " ".join(_WORD.findall(plain(text)))


async def _load(db: AsyncSession) -> _Index:
    index = _Index()
    rows = await db.execute(
        select(Entity.id, EntityRevision.slug)
        .join(EntityRevision, EntityRevision.entity_id == Entity.id)
        .where(canonical_entity_predicate())
    )
    for entity_id, slug in rows:
        index.slugs[entity_id] = slug
        index.by_slug[slug] = entity_id
        # A short slug is often a lower-case acronym; its recorded names say how it is written.
        if len(slug) > ACRONYM_LENGTH:
            index.names.setdefault(_key(slug), set()).add(entity_id)
    terms = await db.execute(
        select(EntityTerm.entity_id, EntityTerm.term, EntityTerm.language, EntityTerm.is_display_name)
    )
    for entity_id, term, language, is_display in terms:
        if entity_id not in index.slugs:
            continue
        if is_display:
            index.display.setdefault(entity_id, {})[language] = term
        key = _key(term)
        if len(key) < 2:
            continue
        acronym = len(term) <= ACRONYM_LENGTH and term.isupper()
        (index.acronyms if acronym else index.names).setdefault(key, set()).add(entity_id)
    return index


async def _index(db: AsyncSession) -> _Index:
    """Rebuilt when the graph changes; on every call when its stamp cannot be read."""
    global _cached
    async with _LOADING:
        stamp = await graph_stamp(db)
        if stamp is not None and _cached is not None and _cached[0] == stamp:
            return _cached[1]
        index = await _load(db)
        _cached = (stamp, index) if stamp is not None else None
        return index


def _distinct(concepts: list[AgentConcept]) -> list[AgentConcept]:
    """Concepts offered together: those sharing their displayed name also show their slug."""
    count = Counter(plain(c.name) for c in concepts)
    return [
        c.model_copy(update={"name": f"{c.name} ({c.slug.replace('-', ' ')})"}) if count[plain(c.name)] > 1 else c
        for c in concepts
    ]


def _singular(key: str) -> str:
    return " ".join(w[:-1] if len(w) > 3 and w[-1] in "sx" else w for w in key.split())


def _find(index: _Index, words: list[str], shouted: bool) -> set[UUID]:
    written = " ".join(words)
    key = _key(written)
    found = set()
    if len(words) > 1 or key not in STOP_WORDS:
        found |= index.names.get(key, set())
    # In a question all in capitals, "AS" is more likely the word than the disease.
    if written.isupper() and not (shouted and key in STOP_WORDS):
        found |= index.acronyms.get(key, set())
    if not found and key not in STOP_WORDS:
        found |= index.names.get(_singular(key), set())
    return found


async def recognise(db: AsyncSession, question: str, lang: str) -> Recognition:
    index = await _index(db)
    words = _TOKEN.findall(question)
    shouted = len(words) > 1 and question.isupper()
    concepts: dict[UUID, AgentConcept] = {}
    ambiguous: dict[str, AmbiguousTerm] = {}
    ignored: dict[str, str] = {}
    start = 0
    while start < len(words):
        if words[start].startswith(_EXACT):
            slug = words[start].removeprefix(_EXACT)
            exact = index.by_slug.get(slug)
            if exact:
                concepts.setdefault(exact, index.concept(exact, lang, slug))
            else:
                ignored.setdefault(words[start], words[start])
            start += 1
            continue
        for length in range(min(MAX_WORDS, len(words) - start), 0, -1):
            part = words[start:start + length]
            found = _find(index, part, shouted)
            if found:
                matched = " ".join(part)
                if len(found) == 1:
                    (entity_id,) = found
                    concepts.setdefault(entity_id, index.concept(entity_id, lang, matched))
                else:
                    candidates = [index.concept(entity_id, lang, matched) for entity_id in found]
                    candidates.sort(key=lambda c: c.slug)
                    ambiguous.setdefault(_key(matched), AmbiguousTerm(matched=matched, candidates=_distinct(candidates)))
                start += length
                break
        else:
            word = words[start]
            if len(word) > 1 and plain(word) not in STOP_WORDS:
                ignored.setdefault(plain(word), word)
            start += 1
    return Recognition(
        concepts=list(concepts.values()), ambiguous=list(ambiguous.values()), ignored=list(ignored.values()),
    )


async def nearby_terms(db: AsyncSession, words: list[str], lang: str, limit: int = 5) -> list[AgentConcept]:
    """Concepts whose name is spelt almost like an unrecognised word, or whose acronym is
    that word in capitals: "ains" is suggested, since small letters can be another word."""
    index = await _index(db)
    near: dict[UUID, AgentConcept] = {}
    for word in words:
        for entity_id in sorted(index.acronyms.get(_key(word), ()), key=str):
            near.setdefault(entity_id, index.concept(entity_id, lang, word))
    for word in [w for w in words if len(w) > ACRONYM_LENGTH][:NEARBY_WORDS]:
        # In a thread: the single process serves the whole site.
        for name in await asyncio.to_thread(
            difflib.get_close_matches, plain(word), list(index.names), n=limit, cutoff=NEARBY_CUTOFF,
        ):
            for entity_id in sorted(index.names[name], key=str):
                near.setdefault(entity_id, index.concept(entity_id, lang, word))
    return _distinct(list(near.values())[:limit])
