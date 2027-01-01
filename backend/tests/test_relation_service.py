"""
Tests for RelationService.

Tests relation CRUD with role management and source_id immutability.
Uses scientifically accurate fibromyalgia/chronic pain test data.
"""
import json

import pytest
from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy import update
from fastapi import HTTPException

from app.models.entity import Entity
from app.models.entity_term import EntityTerm
from app.models.entity_revision import EntityRevision
from app.models.relation_revision import RelationRevision
from app.services.export_service import ExportService
from app.services.relation_service import RelationService
from app.services.source_service import SourceService
from app.services.entity_service import EntityService
from app.schemas.relation import RelationWrite, RoleRevisionWrite as RoleWrite
from app.schemas.source import SourceWrite
from app.schemas.entity import EntityWrite
from fixtures.scientific_data import ScientificEntities


@pytest.mark.asyncio
class TestRelationService:
    """Test RelationService CRUD operations."""

    async def test_create_relation(self, db_session):
        """Test creating a relation with roles."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(SourceWrite(kind="study", title="Test", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.PREGABALIN["slug"]))
        condition = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        payload = RelationWrite(
            source_id=str(source.id),
            kind="effect",
            confidence=0.9,
            direction="positive",
            roles=[
                RoleWrite(role_type="drug", entity_id=str(drug.id)),
                RoleWrite(role_type="condition", entity_id=str(condition.id)),
            ],
        )

        # Act
        result = await relation_service.create(payload)

        # Assert
        assert result.kind == "effect"
        assert result.direction == "positive"
        assert result.source_id == source.id
        assert len(result.roles) == 2
        role_types = {r.role_type for r in result.roles}
        assert "drug" in role_types

    async def test_create_relation_multiple_roles(self, db_session):
        """Test creating relation with multiple roles."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(SourceWrite(kind="study", title="Test", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.PREGABALIN["slug"]))
        disease = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        payload = RelationWrite(
            source_id=str(source.id),
            kind="association",
            confidence=0.9,
            direction="positive",
            roles=[
                RoleWrite(role_type="drug", entity_id=str(drug.id)),
                RoleWrite(role_type="condition", entity_id=str(disease.id)),
            ],
        )

        # Act
        result = await relation_service.create(payload)

        # Assert
        assert len(result.roles) == 2
        role_names = {r.role_type for r in result.roles}
        assert role_names == {"drug", "condition"}

    async def test_get_relation(self, db_session):
        """Test retrieving a relation."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(SourceWrite(kind="study", title="Test", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.DULOXETINE["slug"]))
        condition = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        created = await relation_service.create(
            RelationWrite(
                source_id=str(source.id),
                kind="effect",
                confidence=0.9,
                direction="positive",
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )

        # Act
        result = await relation_service.get(created.id)

        # Assert
        assert result.id == created.id
        assert result.kind == "effect"

    async def test_get_relation_not_found(self, db_session):
        """Test getting non-existent relation raises 404."""
        # Arrange
        service = RelationService(db_session)

        # Act & Assert
        with pytest.raises(HTTPException) as exc_info:
            await service.get(uuid4())
        assert exc_info.value.status_code == 404

    async def test_list_by_source(self, db_session):
        """Test listing relations by source."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source1 = await source_service.create(SourceWrite(kind="study", title="Source 1", url="https://example.com/study"))
        source2 = await source_service.create(SourceWrite(kind="study", title="Source 2", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.DULOXETINE["slug"]))
        condition = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        db_session.add_all([
            EntityTerm(entity_id=drug.id, term="Duloxétine", language="fr", is_display_name=True),
            EntityTerm(entity_id=drug.id, term="Duloxetine", language="en", is_display_name=True),
            EntityTerm(entity_id=drug.id, term="Alias", language="fr", is_display_name=False),
        ])
        await db_session.flush()

        # Create relations for different sources
        await relation_service.create(
            RelationWrite(
                source_id=str(source1.id),
                kind="association",
                confidence=0.9,
                direction="positive",
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )
        await relation_service.create(
            RelationWrite(
                source_id=str(source1.id),
                kind="association",
                confidence=0.9,
                direction="positive",
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )
        await relation_service.create(
            RelationWrite(
                source_id=str(source2.id),
                kind="association",
                confidence=0.9,
                direction="negative",
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )

        # Act
        result = await relation_service.list_by_source(str(source1.id))

        # Assert
        assert len(result) == 2
        assert all(r.source_id == source1.id for r in result)
        for relation in result:
            roles = {role.entity_id: role for role in relation.roles}
            assert roles[drug.id].display_names == {"fr": "Duloxétine", "en": "Duloxetine"}
            assert roles[drug.id].entity_slug == ScientificEntities.DULOXETINE["slug"]
            assert "display_names" not in roles[condition.id].model_dump()

    async def test_list_all_names_participants_and_pages_a_batch_once(self, db_session):
        """Rows sharing a timestamp appear once across pages, with their display names."""
        relation_service = RelationService(db_session)
        source = await SourceService(db_session).create(
            SourceWrite(kind="study", title="Batch", url="https://example.com/batch")
        )
        entity_service = EntityService(db_session)
        drug = await entity_service.create(EntityWrite(slug="duloxetine"))
        pain = await entity_service.create(EntityWrite(slug="chronic-pain"))
        db_session.add(EntityTerm(entity_id=drug.id, term="Duloxétine", language="fr", is_display_name=True))
        created = [
            await relation_service.create(RelationWrite(
                source_id=str(source.id), kind="treats", direction="supports",
                roles=[
                    RoleWrite(role_type="agent", entity_id=str(drug.id)),
                    RoleWrite(role_type="target", entity_id=str(pain.id)),
                ],
            ))
            for _ in range(5)
        ]
        await db_session.execute(
            update(RelationRevision).values(created_at=datetime(2026, 12, 31, tzinfo=timezone.utc))
        )
        await db_session.commit()

        pages = [await relation_service.list_all(limit=2, offset=offset) for offset in (0, 2, 4)]

        items = [item for page in pages for item in page.items]
        assert [item.id for item in items] == sorted(relation.id for relation in created)
        for item in items:
            roles = {role.entity_id: role for role in item.roles}
            assert roles[drug.id].display_names == {"fr": "Duloxétine"}
            assert roles[pain.id].entity_slug == "chronic-pain"

    async def test_get_names_participants(self, db_session):
        """The extraction page shows names, not slugs: get() carries display names too."""
        relation_service = RelationService(db_session)
        source = await SourceService(db_session).create(
            SourceWrite(kind="study", title="One", url="https://example.com/one")
        )
        entity_service = EntityService(db_session)
        drug = await entity_service.create(EntityWrite(slug="duloxetine"))
        pain = await entity_service.create(EntityWrite(slug="chronic-pain"))
        db_session.add(EntityTerm(entity_id=drug.id, term="Duloxétine", language="fr", is_display_name=True))
        created = await relation_service.create(RelationWrite(
            source_id=str(source.id), kind="treats", direction="supports",
            roles=[
                RoleWrite(role_type="agent", entity_id=str(drug.id)),
                RoleWrite(role_type="target", entity_id=str(pain.id)),
            ],
        ))
        await db_session.commit()

        result = await relation_service.get(created.id)

        roles = {role.entity_id: role for role in result.roles}
        assert roles[drug.id].display_names == {"fr": "Duloxétine"}
        assert roles[pain.id].entity_slug == "chronic-pain"

    async def test_list_all_filters_by_entity_and_kind(self, db_session):
        """Filters combine, count only what matches and ignore replaced revisions."""
        relation_service = RelationService(db_session)
        entity_service = EntityService(db_session)
        source = await SourceService(db_session).create(
            SourceWrite(kind="study", title="Filters", url="https://example.com/filters")
        )
        drug, pain, nausea = [
            await entity_service.create(EntityWrite(slug=slug)) for slug in ("duloxetine", "chronic-pain", "nausea")
        ]

        def payload(kind, agent, target):
            return RelationWrite(source_id=str(source.id), kind=kind, direction="supports", roles=[
                RoleWrite(role_type="agent", entity_id=str(agent.id)),
                RoleWrite(role_type="target", entity_id=str(target.id)),
            ])

        treats = await relation_service.create(payload("treats", drug, pain))
        causes = await relation_service.create(payload("causes", drug, nausea))
        revised = await relation_service.create(payload("associated_with", pain, drug))
        await relation_service.update(revised.id, payload("associated_with", pain, nausea))

        async def found(**filters):
            page = await relation_service.list_all(**filters)
            assert page.total == len(page.items)
            # The export of a filtered list holds the same relations.
            exported = json.loads(await ExportService(db_session).export_relations(
                "json", entity_id=filters.get("entity_id"), relation_kind=filters.get("kind")
            ))
            assert {item["id"] for item in exported["relations"]} == {str(item.id) for item in page.items}
            return {item.id for item in page.items}

        assert await found(entity_id=drug.id) == {treats.id, causes.id}
        assert await found(entity_id=nausea.id) == {causes.id, revised.id}
        assert await found(kind="causes") == {causes.id}
        assert await found(entity_id=drug.id, kind="treats") == {treats.id}
        assert await found(entity_id=uuid4()) == set()

    async def test_export_writes_every_relation_as_turtle(self, db_session, monkeypatch):
        """Whatever its roles, each relation is a node naming its reading, source and participants."""
        # One id per query: a batch boundary must not lose or mix up any role.
        monkeypatch.setattr("app.services.export_service.ROLE_LOOKUP_BATCH_SIZE", 1)
        source = await SourceService(db_session).create(
            SourceWrite(kind="study", title='The "first" trial', url="https://example.com/study")
        )
        entity_service = EntityService(db_session)
        drug = await entity_service.create(EntityWrite(slug="pregabalin"))
        pain = await entity_service.create(EntityWrite(slug="chronic-pain"))
        adults = await entity_service.create(EntityWrite(slug="adults"))
        relation_service = RelationService(db_session)

        async def record(kind, roles, **fields):
            return await relation_service.create(RelationWrite(
                source_id=str(source.id), kind=kind, confidence=0.8, direction="supports",
                roles=[RoleWrite(role_type=role, entity_id=str(entity.id)) for role, entity in roles],
                **fields,
            ))

        treats = await record(
            "treats", [("agent", drug), ("target", pain), ("population", adults)],
            notes={"en": "Two arms"}, scope={"dose": "300 mg"},
        )
        prevalence = await record("prevalence_in", [("target", pain), ("population", adults)])

        export_service = ExportService(db_session)
        turtle = await export_service.export_relations("rdf")
        exported = json.loads(await export_service.export_relations("json"))["relations"]

        assert {item["id"]: len(item["roles"]) for item in exported} == {
            str(treats.id): 3, str(prevalence.id): 2,
        }
        nodes = {
            block.split(" ", 1)[0]: block
            for block in turtle.split("\n\n") if block.startswith("relation:")
        }
        assert set(nodes) == {f"relation:{treats.id}", f"relation:{prevalence.id}"}
        node = nodes[f"relation:{treats.id}"]
        assert "a hypha:Relation ;" in node
        assert 'hypha:kind "treats" ;' in node
        assert 'hypha:direction "supports" ;' in node
        assert "hypha:confidence 0.8 ;" in node
        assert f"dc:source source:{source.id} ;" in node
        assert '300 mg' in node
        assert 'Two arms' in node
        for role, slug in (("agent", "pregabalin"), ("target", "chronic-pain"), ("population", "adults")):
            assert f'hypha:role [ hypha:roleType "{role}" ; hypha:entity entity:{slug}' in node
        assert turtle.count(f"source:{source.id} a hypha:Source ;") == 1
        assert 'dc:title "The \\"first\\" trial"' in turtle

    async def test_update_relation(self, db_session):
        """Test updating a relation."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(SourceWrite(kind="study", title="Test", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.DULOXETINE["slug"]))
        condition = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        created = await relation_service.create(
            RelationWrite(
                source_id=str(source.id),
                kind="association",
                confidence=0.9,
                direction="positive",
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )

        # Act
        updated = await relation_service.update(
            created.id,
            RelationWrite(
                source_id=str(source.id),  # Same source_id
                kind="mechanism",  # Changed
                direction="negative",  # Changed
                confidence=0.8,
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )

        # Assert
        assert updated.id == created.id
        assert updated.kind == "mechanism"
        assert updated.direction == "negative"

    async def test_update_relation_source_id_immutable(self, db_session):
        """Test that updating source_id raises error (immutable)."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source1 = await source_service.create(SourceWrite(kind="study", title="Source 1", url="https://example.com/study"))
        source2 = await source_service.create(SourceWrite(kind="study", title="Source 2", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.DULOXETINE["slug"]))
        condition = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        created = await relation_service.create(
            RelationWrite(
                source_id=str(source1.id),
                kind="association",
                confidence=0.9,
                direction="positive",
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )

        # Act & Assert - Attempting to change source_id should fail
        with pytest.raises(HTTPException) as exc_info:
            await relation_service.update(
                created.id,
                RelationWrite(
                    source_id=str(source2.id),  # Different source_id
                    kind="effect",
                    confidence=0.9,
                    direction="positive",
                    roles=[
                        RoleWrite(role_type="drug", entity_id=str(drug.id)),
                        RoleWrite(role_type="condition", entity_id=str(condition.id)),
                    ],
                )
            )
        assert exc_info.value.status_code == 400
        assert "cannot change source_id" in exc_info.value.detail.lower()

    async def test_update_relation_not_found(self, db_session):
        """Test updating non-existent relation raises 404."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(SourceWrite(kind="study", title="Test", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.DULOXETINE["slug"]))
        condition = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        # Act & Assert
        with pytest.raises(HTTPException) as exc_info:
            await relation_service.update(
                uuid4(),
                RelationWrite(
                    source_id=str(source.id),
                    kind="association",
                    confidence=0.9,
                    direction="positive",
                    roles=[
                        RoleWrite(role_type="drug", entity_id=str(drug.id)),
                        RoleWrite(role_type="condition", entity_id=str(condition.id)),
                    ],
                )
            )
        assert exc_info.value.status_code == 404

    async def test_delete_relation(self, db_session):
        """Test deleting a relation."""
        # Arrange
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(SourceWrite(kind="study", title="Test", url="https://example.com/study"))
        drug = await entity_service.create(EntityWrite(slug=ScientificEntities.DULOXETINE["slug"]))
        condition = await entity_service.create(EntityWrite(slug=ScientificEntities.WIDESPREAD_MUSCULOSKELETAL_PAIN["slug"]))

        created = await relation_service.create(
            RelationWrite(
                source_id=str(source.id),
                kind="association",
                confidence=0.9,
                direction="positive",
                roles=[
                    RoleWrite(role_type="drug", entity_id=str(drug.id)),
                    RoleWrite(role_type="condition", entity_id=str(condition.id)),
                ],
            )
        )

        # Act
        await relation_service.delete(created.id)

        # Assert
        with pytest.raises(HTTPException) as exc_info:
            await relation_service.get(created.id)
        assert exc_info.value.status_code == 404

    async def test_delete_relation_not_found(self, db_session):
        """Test deleting non-existent relation raises 404."""
        # Arrange
        service = RelationService(db_session)

        # Act & Assert
        with pytest.raises(HTTPException) as exc_info:
            await service.delete(uuid4())
        assert exc_info.value.status_code == 404

    async def test_create_relation_rejects_merged_entity(self, db_session):
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(
            SourceWrite(kind="study", title="Test", url="https://example.com/study")
        )
        merged_entity = await entity_service.create(EntityWrite(slug="merged-target"))
        canonical_entity = await entity_service.create(EntityWrite(slug="canonical-target"))

        await db_session.execute(
            update(Entity).where(Entity.id == merged_entity.id).values(is_merged=True)
        )
        await db_session.execute(
            update(EntityRevision)
            .where(EntityRevision.entity_id == merged_entity.id)
            .values(is_current=False)
        )
        await db_session.commit()

        with pytest.raises(HTTPException) as exc_info:
            await relation_service.create(
                RelationWrite(
                    source_id=str(source.id),
                    kind="association",
                    confidence=0.8,
                    direction="positive",
                    roles=[
                        RoleWrite(role_type="subject", entity_id=str(merged_entity.id)),
                        RoleWrite(role_type="condition", entity_id=str(canonical_entity.id)),
                    ],
                )
            )

        assert exc_info.value.status_code == 400
        assert "not available" in exc_info.value.detail.lower()

    async def test_update_relation_rejects_rejected_entity(self, db_session):
        source_service = SourceService(db_session)
        entity_service = EntityService(db_session)
        relation_service = RelationService(db_session)

        source = await source_service.create(
            SourceWrite(kind="study", title="Test", url="https://example.com/study")
        )
        approved_entity = await entity_service.create(EntityWrite(slug="approved"))
        rejected_entity = await entity_service.create(EntityWrite(slug="rejected"))

        created = await relation_service.create(
            RelationWrite(
                source_id=str(source.id),
                kind="association",
                confidence=0.9,
                direction="positive",
                roles=[
                    RoleWrite(role_type="subject", entity_id=str(approved_entity.id)),
                    RoleWrite(role_type="condition", entity_id=str(rejected_entity.id)),
                ],
            )
        )

        await db_session.execute(
            update(Entity).where(Entity.id == rejected_entity.id).values(is_rejected=True)
        )
        await db_session.commit()

        with pytest.raises(HTTPException) as exc_info:
            await relation_service.update(
                created.id,
                RelationWrite(
                    source_id=str(source.id),
                    kind="association",
                    confidence=0.7,
                    direction="positive",
                    roles=[
                        RoleWrite(role_type="subject", entity_id=str(approved_entity.id)),
                        RoleWrite(role_type="condition", entity_id=str(rejected_entity.id)),
                    ],
                ),
            )

        assert exc_info.value.status_code == 400
        assert "not available" in exc_info.value.detail.lower()
