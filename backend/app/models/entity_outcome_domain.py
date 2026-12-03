from datetime import datetime
from uuid import UUID as PyUUID

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String, Text, text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.models.base import Base, UUIDMixin


class EntityOutcomeDomain(Base, UUIDMixin):
    """
    An entity used as an outcome, linked to a domain of the outcome grid
    (backend/data/outcome_domains.json, TODO-outcome-domains.md):
    "aspect" (sleep-quality -> sleep) and "instrument" (psqi -> sleep) count in the
    domain; "covers" (fiq -> pain, fatigue, sleep...) marks a composite, never counted.

    Separate from the is-a hierarchy: low-back-pain is a pain (condition), but treating
    low back pain is not an outcome in the pain domain. Links are deactivated, never deleted.
    """

    __tablename__ = "entity_outcome_domains"
    __table_args__ = (
        Index(
            "uq_entity_outcome_domains_active",
            "entity_id",
            "domain_key",
            unique=True,
            postgresql_where=text("is_active"),
            sqlite_where=text("is_active"),
        ),
        Index("ix_entity_outcome_domains_entity", "entity_id"),
        Index("ix_entity_outcome_domains_run_label", "run_label"),
    )

    entity_id: Mapped[PyUUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("entities.id", ondelete="CASCADE"), nullable=False
    )
    domain_key: Mapped[str] = mapped_column(String, nullable=False)
    link_type: Mapped[str] = mapped_column(String, nullable=False)  # aspect | instrument | covers
    # "classification" (scripts/classify_outcome_domains.py, two-model check) or "manual".
    origin: Mapped[str] = mapped_column(String, nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    run_label: Mapped[str | None] = mapped_column(String, nullable=True)
    created_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("true"), default=True)
    deactivated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    deactivated_by_user_id: Mapped[PyUUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    deactivation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
