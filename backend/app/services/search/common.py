import re
import unicodedata
from collections.abc import Awaitable, Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import TypeVar

from sqlalchemy import String, and_, cast, false, func, or_, select, true
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql import ColumnElement, Select

ResultT = TypeVar("ResultT")
RowT = TypeVar("RowT")


_VARIANTS = {
    "a": "àáâãäå", "c": "ç", "e": "èéêë", "i": "ìíîï", "n": "ñ", "o": "òóôõö", "u": "ùúûü", "y": "ýÿ",
}
_SEPARATOR = r"(?:\W|_)"


def fold(text: str) -> str:
    """Lower-case, unaccented words separated by single spaces."""
    plain = "".join(
        char for char in unicodedata.normalize("NFD", text.lower()) if not unicodedata.combining(char)
    ).replace("œ", "oe").replace("æ", "ae")
    return " ".join("".join(char if char.isalnum() else " " for char in plain).split())


def _pattern(phrase: str) -> str:
    """Regular expression finding a folded phrase in text as it was written.

    Folding the columns instead, with translate(), took 20 times longer on the relations.
    A folded phrase holds only letters, digits and spaces, so nothing needs escaping.
    """
    pattern = ""
    for char in phrase.replace("oe", "œ").replace("ae", "æ"):
        if char == " ":
            pattern += f"{_SEPARATOR}+"
        elif char in "œæ":
            first, second = ("oe" if char == "œ" else "ae")
            pattern += f"(?:{char}|[{first}{_VARIANTS[first]}][{second}{_VARIANTS[second]}])"
        elif char in _VARIANTS:
            pattern += f"[{char}{_VARIANTS[char]}]"
        else:
            pattern += char
    return pattern


def _matches(text: ColumnElement[str], pattern: str) -> ColumnElement[bool]:
    return func.coalesce(text, "").regexp_match(f"(?i){pattern}")


def json_text(column: object) -> ColumnElement[str]:
    return cast(cast(column, JSONB), String)


def equals(text: ColumnElement[str], phrase: str) -> ColumnElement[bool]:
    return _matches(text, f"^{_SEPARATOR}*{_pattern(phrase)}{_SEPARATOR}*$")


def made_only_of(text: ColumnElement[str], words: Sequence[str]) -> ColumnElement[bool]:
    choices = "|".join(_pattern(word) for word in words)
    return and_(
        # Implied by the second test, and ten times faster to rule a row out.
        _matches(text, f"^{_SEPARATOR}*(?:{choices})"),
        _matches(text, f"^{_SEPARATOR}*(?:(?:{choices}){_SEPARATOR}*)+$"),
    )


def starts_with(text: ColumnElement[str], phrase: str) -> ColumnElement[bool]:
    return _matches(text, f"^{_SEPARATOR}*{_pattern(phrase)}")


def has_word_start(text: ColumnElement[str], *phrases: str) -> ColumnElement[bool]:
    choices = "|".join(_pattern(phrase) for phrase in phrases)
    return _matches(text, f"(?:^|{_SEPARATOR})(?:{choices})")


def has_phrase(text: ColumnElement[str], phrase: str) -> ColumnElement[bool]:
    return _matches(text, _pattern(phrase)) if len(phrase) > 3 else has_word_start(text, phrase)


@dataclass(frozen=True)
class QueryPart:
    """Consecutive query words, with the other recorded names of the concept they name."""

    words: tuple[str, ...]
    names: tuple[str, ...] = ()


def matches_parts(
    parts: Sequence[QueryPart],
    matches: Callable[[Callable[[ColumnElement[str]], ColumnElement[bool]]], ColumnElement[bool]],
) -> ColumnElement[bool]:
    """Every part must match, by all its words or by another complete name.

    `matches` applies a text condition to the searchable fields of a row.
    """
    if not parts:
        return false()

    def part_matches(part: QueryPart) -> ColumnElement[bool]:
        typed = and_(*(matches(lambda text, word=word: has_phrase(text, word)) for word in part.words))
        if not part.names:
            return typed
        return or_(typed, matches(lambda text: has_word_start(text, *part.names)))

    return and_(*(part_matches(part) for part in parts))


def in_fields(*fields: ColumnElement[str]):
    return lambda condition: or_(*(condition(field) for field in fields))


def build_snippet(
    value: Mapping[str, object] | None,
    language: str | None = None,
    max_length: int = 150,
) -> dict[str, str | None]:
    """Start of a recorded text and its language, as `snippet` fields of a result.

    The reader's language comes first, then English, then text recorded without a
    language, then any other language. Other keys, such as `graph_cleaning`, are not text
    to read.
    """
    texts = {
        key: text
        for key, text in (value or {}).items()
        if re.fullmatch(r"[a-z]{2}|", key) and isinstance(text, str) and text.strip()
    }
    key = next((key for key in (language, "en", "", *sorted(texts)) if key in texts), None)
    if key is None:
        return {"snippet": None, "snippet_language": None}
    text = texts[key]
    return {
        "snippet": f"{text[:max_length]}..." if len(text) > max_length else text,
        "snippet_language": key or None,
    }


async def fetch_ranked_page(
    db: AsyncSession,
    *,
    base_query: Select[tuple[RowT]],
    row_id: ColumnElement[object],
    relevance_score: ColumnElement[float],
    order_by: Sequence[ColumnElement[object]],
    limit: int,
    offset: int,
) -> tuple[list[RowT], int]:
    """Rows of one page, each followed by its score, and the number of matches.

    The text conditions read whole tables, so one statement both counts and ranks.
    """
    ranked = base_query.with_only_columns(
        row_id.label("id"),
        relevance_score.label("score"),
        func.row_number().over(order_by=order_by).label("position"),
    ).cte("ranked")
    total = select(func.count().label("matches")).select_from(ranked).subquery()
    page = (
        select(ranked)
        .where(ranked.c.position > offset, ranked.c.position <= offset + limit)
        .subquery()
    )
    # The outer join keeps the total when the page is beyond the last match.
    found = (
        await db.execute(
            select(total.c.matches, page.c.id, page.c.score)
            .select_from(total.outerjoin(page, true()))
            .order_by(page.c.position)
        )
    ).all()
    scores = {found_id: score for _, found_id, score in found if found_id is not None}
    if not scores:
        return [], found[0].matches
    loaded = await db.execute(base_query.add_columns(row_id.label("id")).where(row_id.in_(scores)))
    by_id = {row.id: row for row in loaded.all()}
    return [(*by_id[found_id][:-1], score) for found_id, score in scores.items()], found[0].matches


async def execute_ranked_query(
    db: AsyncSession,
    *,
    base_query: Select[tuple[RowT]],
    row_id: ColumnElement[object],
    relevance_score: ColumnElement[float],
    order_by: Sequence[ColumnElement[object]],
    limit: int,
    offset: int,
    map_row: Callable[[RowT], Awaitable[ResultT] | ResultT],
) -> tuple[list[ResultT], int]:
    rows, total = await fetch_ranked_page(
        db,
        base_query=base_query,
        row_id=row_id,
        relevance_score=relevance_score,
        order_by=order_by,
        limit=limit,
        offset=offset,
    )

    results: list[ResultT] = []
    for row in rows:
        mapped = map_row(row)
        if isinstance(mapped, Awaitable):
            results.append(await mapped)
        else:
            results.append(mapped)

    return results, total
