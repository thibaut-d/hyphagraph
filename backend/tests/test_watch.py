"""What is new on a subject: selection, period, findings and corrected readings."""
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.database import get_db
from app.main import app
from app.models.entity import Entity
from app.models.entity_merge_record import EntityMergeRecord
from app.models.entity_revision import EntityRevision
from app.models.entity_subsumption import EntitySubsumption
from app.models.entity_term import EntityTerm
from app.models.relation import Relation
from app.models.relation_revision import RelationRevision
from app.models.relation_role_revision import RelationRoleRevision
from app.models.source import Source
from app.models.source_revision import SourceRevision
from app.models.ui_category import UiCategory
from app.services import watch_service
from app.services.watch_service import period_start

TODAY = date(2027, 1, 1)
NOW = datetime(2027, 1, 1, 12, tzinfo=timezone.utc)


class Graph:
    def __init__(self, db):
        self.db = db
        self.entities = {}

    async def entity(self, slug, names=None, aliases=(), category=None):
        entity = Entity(id=uuid4())
        self.db.add(entity)
        await self.db.flush()
        self.db.add(EntityRevision(
            id=uuid4(), entity_id=entity.id, slug=slug, is_current=True, status="confirmed", ui_category_id=category,
        ))
        for language, term in (names or {}).items():
            self.db.add(EntityTerm(id=uuid4(), entity_id=entity.id, term=term, language=language, is_display_name=True))
        for term in aliases:
            self.db.add(EntityTerm(id=uuid4(), entity_id=entity.id, term=term, language=None))
        self.entities[slug] = entity.id
        return entity.id

    async def kind_of(self, child, parent, active=True):
        self.db.add(EntitySubsumption(
            id=uuid4(), child_entity_id=self.entities[child], parent_entity_id=self.entities[parent],
            origin="manual", is_active=active,
        ))
        await self.db.flush()

    async def source(self, title, pubmed_date=None, year=2026, design="trial"):
        source = Source(id=uuid4())
        self.db.add(source)
        await self.db.flush()
        metadata = {"study_design": design} | ({"pubmed_date": pubmed_date} if pubmed_date else {})
        self.db.add(SourceRevision(
            id=uuid4(), source_id=source.id, kind="study", title=title, url="u", year=year, origin="Pain",
            is_current=True, status="confirmed", source_metadata=metadata,
        ))
        await self.db.flush()
        return source.id

    async def relation(self, source_id, roles, directions=("supports",), ages=None, rejected=False, status="confirmed"):
        """One revision per direction; `ages` is the age of each in days."""
        relation = Relation(id=uuid4(), source_id=source_id, is_rejected=rejected)
        self.db.add(relation)
        await self.db.flush()
        ages = ages or [5 * (len(directions) - i) for i in range(len(directions))]
        for i, direction in enumerate(directions):
            revision = RelationRevision(
                id=uuid4(), relation_id=relation.id, kind="treats", direction=direction, status=status,
                is_current=i == len(directions) - 1, created_at=NOW - timedelta(days=ages[i]),
            )
            self.db.add(revision)
            await self.db.flush()
            for role, slug in roles:
                self.db.add(RelationRoleRevision(
                    id=uuid4(), relation_revision_id=revision.id, entity_id=self.entities[slug], role_type=role,
                ))
        await self.db.flush()
        return relation.id


@pytest_asyncio.fixture
async def graph(db_session, monkeypatch):
    monkeypatch.setattr(watch_service, "_today", lambda: TODAY)
    graph = Graph(db_session)
    diseases = UiCategory(id=uuid4(), slug="diseases", labels={"fr": "Maladies"}, order=1)
    outcomes = UiCategory(id=uuid4(), slug="outcomes", labels={"fr": "Résultats"}, order=2)
    db_session.add_all([diseases, outcomes])
    await db_session.flush()
    await graph.entity("fibromyalgia", {"fr": "fibromyalgie", "en": "fibromyalgia"}, ["FMS"], diseases.id)
    await graph.entity("juvenile-fibromyalgia", {"fr": "fibromyalgie juvénile"}, [], diseases.id)
    await graph.entity("cannabidiol", {"fr": "cannabidiol"}, ["CBD"])
    await graph.entity("placebo")
    await graph.entity("post-herpetic-neuralgia", {"fr": "névralgie post-zostérienne"}, [], diseases.id)
    await graph.entity("pain", {"fr": "douleur"}, [], outcomes.id)
    return graph


@pytest_asyncio.fixture
async def get(db_session):
    async def override():
        yield db_session

    app.dependency_overrides[get_db] = override
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        async def call(path, status=200, **params):
            response = await client.get(f"/api/watch/{path}", params=params)
            assert response.status_code == status, response.text
            return response.json()
        yield call
    app.dependency_overrides.clear()


def titles(answer):
    return [item["source"]["title"] for item in answer["items"]]


def test_period_starts_on_the_same_day_or_the_last_one():
    assert period_start(3, date(2027, 1, 1)) == date(2026, 10, 1)
    assert period_start(1, date(2026, 3, 31)) == date(2026, 2, 28)
    assert period_start(12, date(2028, 2, 29)) == date(2027, 2, 28)
    assert period_start(24, date(2027, 1, 1)) == date(2025, 1, 1)


@pytest.mark.asyncio
async def test_publications_follow_the_period_and_the_design(graph, get):
    for title, day, year, design in [
        ("first day", "2026-10-01", 2026, "trial"), ("day before", "2026-09-30", 2026, "trial"),
        ("latest", "2026-12-30", 2027, "meta_analysis"), ("old, indexed late", "2026-12-01", 1998, "trial"),
    ]:
        source = await graph.source(title, day, year, design)
        await graph.relation(source, [("agent", "cannabidiol"), ("target", "fibromyalgia")])

    answer = await get("publications", subject="fibromyalgia")
    assert titles(answer) == ["latest", "first day"]
    assert (answer["total"], answer["since"]) == (2, "2026-10-01")
    assert answer["subjects"][0]["display_names"]["fr"] == "fibromyalgie"
    assert titles(await get("publications", subject="fibromyalgia", design="trial")) == ["first day"]
    assert titles(await get("publications", subject="fibromyalgia", months=6)) == ["latest", "first day", "day before"]
    page = await get("publications", subject="fibromyalgia", months=6, limit=1, offset=1)
    assert titles(page) == ["first day"] and page["total"] == 3


@pytest.mark.asyncio
async def test_without_a_pubmed_date_only_a_year_wholly_in_the_period_counts(graph, get):
    for year in (2024, 2025, 2026):
        source = await graph.source(f"guideline {year}", None, year, "guideline")
        await graph.relation(source, [("target", "fibromyalgia")])
    assert titles(await get("publications", subject="fibromyalgia", months=3)) == []
    assert titles(await get("publications", subject="fibromyalgia", months=12)) == ["guideline 2026"]
    answer = await get("publications", subject="fibromyalgia", months=24)
    assert titles(answer) == ["guideline 2026", "guideline 2025"]
    assert answer["items"][0]["source"]["pubmed_date"] is None


@pytest.mark.asyncio
async def test_any_subject_or_all_in_one_finding(graph, get):
    day = "2026-12-01"
    linked = await graph.source("linked", day)
    await graph.relation(linked, [("agent", "cannabidiol"), ("target", "fibromyalgia")])
    apart = await graph.source("apart", day)
    await graph.relation(apart, [("agent", "cannabidiol"), ("target", "pain")])
    await graph.relation(apart, [("target", "fibromyalgia")])
    control = await graph.source("only as comparator", day)
    await graph.relation(control, [("control_group", "cannabidiol"), ("target", "pain")])
    both = ["fibromyalgia", "cannabidiol"]
    assert set(titles(await get("publications", subject=both))) == {"linked", "apart"}
    assert titles(await get("publications", subject=both, link="all")) == ["linked"]
    assert set(titles(await get("publications"))) == {"linked", "apart", "only as comparator"}


@pytest.mark.asyncio
async def test_same_statement_keeps_contradictory_directions_together(graph, get):
    source = await graph.source("mixed", "2026-12-01")
    roles = [("agent", "cannabidiol"), ("target", "fibromyalgia"), ("control_group", "placebo")]
    for direction in ("supports", "supports", "contradicts"):
        await graph.relation(source, roles, (direction,))
    await graph.relation(source, [("agent", "cannabidiol"), ("target", "pain")])
    await graph.relation(source, roles, ("supports",), rejected=True)
    await graph.relation(source, roles, ("supports",), status="draft")
    [item] = (await get("publications", subject="fibromyalgia"))["items"]
    [finding] = item["findings"]
    assert finding["directions"] == {"supports": 2, "contradicts": 1}
    assert len(finding["relation_ids"]) == 3
    assert {p["entity_slug"] for p in finding["participants"]} == {"cannabidiol", "fibromyalgia"}
    assert len((await get("publications"))["items"][0]["findings"]) == 2


@pytest.mark.asyncio
async def test_readings_list_direction_changes_only(graph, get):
    roles = [("target", "fibromyalgia")]
    source = await graph.source("corrected", "2010-01-01", 2010)
    fixed = await graph.relation(source, roles, ("contradicts", "neutral"))
    edited = await graph.relation(source, roles, ("supports", "neutral", "neutral"), [30, 20, 1])
    await graph.relation(source, roles, ("supports", "supports"))
    await graph.relation(source, roles, ("supports", "contradicts"), [300, 200])
    await graph.relation(source, roles, ("supports", "contradicts"), rejected=True)
    other = await graph.source("other subject", "2026-12-01")
    await graph.relation(other, [("target", "pain")], ("supports", "neutral"))

    answer = await get("readings", subject="fibromyalgia")
    assert (answer["total"], answer["change_total"]) == (1, 2)
    changes = answer["items"][0]["changes"]
    assert [(c["relation_id"], c["previous_direction"], c["direction"]) for c in changes] == [
        (str(fixed), "contradicts", "neutral"), (str(edited), "supports", "neutral"),
    ]
    assert changes[1]["changed_at"].startswith("2026-12-12")
    assert (await get("readings", subject="fibromyalgia", months=12))["change_total"] == 3
    assert (await get("readings"))["total"] == 2
    page = await get("readings", limit=1, offset=1)
    assert len(page["items"]) == 1 and page["change_total"] == 3


@pytest.mark.asyncio
async def test_subject_search_ranks_names_and_shows_the_alias(graph, get):
    source = await graph.source("a", "2026-12-01")
    await graph.relation(source, [("target", "juvenile-fibromyalgia")])

    def slugs(options):
        return [o["slug"] for o in options]

    assert slugs(await get("subjects", query="fibromyalgie")) == ["fibromyalgia", "juvenile-fibromyalgia"]
    [cbd] = await get("subjects", query="cbd")
    assert (cbd["slug"], cbd["matched"]) == ("cannabidiol", "CBD")
    [neuralgia] = await get("subjects", query="NEVRALGIE post")
    assert neuralgia["matched"] is None and neuralgia["category"] == {"fr": "Maladies"}
    assert await get("subjects", query="%") == [] and await get("subjects", query="zzz") == []
    [suggested] = await get("subjects")
    assert (suggested["slug"], suggested["recent_count"]) == ("juvenile-fibromyalgia", 1)


@pytest.mark.asyncio
async def test_merged_subject_is_followed_and_unknown_one_refused(graph, get, db_session):
    source = await graph.source("a", "2026-12-01")
    await graph.relation(source, [("target", "fibromyalgia")])
    db_session.add(EntityMergeRecord(
        id=uuid4(), source_entity_id=graph.entities["placebo"], target_entity_id=graph.entities["fibromyalgia"],
        source_slug="fibro-old", target_slug="fibromyalgia",
    ))
    await db_session.flush()
    answer = await get("publications", subject=["fibro-old", "fibromyalgia"], link="all")
    assert [s["slug"] for s in answer["subjects"]] == ["fibromyalgia"] and answer["total"] == 1
    assert (await get("publications", 404, subject="nope"))["error"]["context"]["entity_id"] == "nope"
    await get("publications", 422, months=5)
    await get("publications", 422, months="x")


@pytest.mark.asyncio
async def test_a_subject_brings_its_subtypes_unless_told_otherwise(graph, get):
    await graph.kind_of("fibromyalgia", "pain")
    await graph.kind_of("juvenile-fibromyalgia", "fibromyalgia")
    await graph.kind_of("post-herpetic-neuralgia", "pain", active=False)
    for title, slug in [("broad", "pain"), ("narrow", "juvenile-fibromyalgia"), ("unlinked", "post-herpetic-neuralgia")]:
        source = await graph.source(title, "2026-12-01")
        await graph.relation(source, [("agent", "cannabidiol"), ("target", slug)], ("supports", "neutral"))

    answer = await get("publications", subject="pain")
    assert set(titles(answer)) == {"broad", "narrow"}
    [pain] = answer["subjects"]
    assert {s["slug"] for s in pain["narrower"]} == {"fibromyalgia", "juvenile-fibromyalgia"}
    readings = await get("readings", subject="pain")
    assert readings["change_total"] == 2 and len(readings["subjects"][0]["narrower"]) == 2

    exact = await get("publications", subject="pain", narrower="false")
    assert titles(exact) == ["broad"]
    assert len(exact["subjects"][0]["narrower"]) == 2, "still says what is left out"
    assert titles(await get("publications", subject="juvenile-fibromyalgia")) == ["narrow"]

    # The count beside a name is the number of publications that choosing it lists.
    [option] = [o for o in await get("subjects", query="douleur") if o["slug"] == "pain"]
    assert option["recent_count"] == (await get("publications", subject="pain", months=24))["total"] == 2


@pytest.mark.asyncio
async def test_a_subject_and_its_subtype_are_linked_only_by_two_participants(graph, get):
    await graph.kind_of("juvenile-fibromyalgia", "fibromyalgia")
    alone = await graph.source("subtype alone", "2026-12-01")
    await graph.relation(alone, [("target", "juvenile-fibromyalgia")])
    compared = await graph.source("both named", "2026-12-01")
    await graph.relation(compared, [("target", "juvenile-fibromyalgia"), ("population", "fibromyalgia")])
    both = ["fibromyalgia", "juvenile-fibromyalgia"]
    assert titles(await get("publications", subject=both, link="all")) == ["both named"]
    assert set(titles(await get("publications", subject=both))) == {"subtype alone", "both named"}
