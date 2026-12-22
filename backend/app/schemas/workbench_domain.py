"""Validated vocabulary and comparison rules for explicitly selected workbench domains."""

from collections.abc import Iterable
from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import ConfigDict, Field, model_validator

from app.schemas.base import Schema

Identifier = Annotated[str, Field(pattern=r"^[a-zA-Z][\w.-]*:[\w.:-]+$")]
Text = Annotated[str, Field(pattern=r"\S")]
Number = Annotated[Decimal, Field(max_digits=18, decimal_places=9, allow_inf_nan=False)]
Kind = Literal[
    "finding",
    "recommendation",
    "restriction",
    "step",
    "rule",
    "criterion",
    "definition",
    "instrument",
    "score",
]


class Contract(Schema):
    model_config = ConfigDict(frozen=True, revalidate_instances="always")


def unique(values: Iterable[str], label: str) -> None:
    seen: set[str] = set()
    for value in values:
        if value in seen:
            raise ValueError(f"duplicate {label} {value}")
        seen.add(value)


class Concept(Contract):
    id: Identifier
    label: Text
    aliases: tuple[Identifier, ...] = ()


class RoleSpec(Contract):
    role: Identifier
    allowed: tuple[Identifier, ...] = Field(min_length=1)
    minimum: int = Field(default=1, ge=0, strict=True)
    maximum: int = Field(default=1, gt=0, strict=True)

    @model_validator(mode="after")
    def check_bounds(self) -> Self:
        unique(self.allowed, "allowed concept")
        if not self.minimum <= self.maximum <= len(self.allowed):
            raise ValueError(f"invalid cardinality for {self.role}")
        return self


class Conversion(Contract):
    """An approved affine mapping to the dimension's canonical unit."""

    reference: Identifier
    multiplier: Number = Field(gt=0)
    offset: Number


class AlternateUnit(Contract):
    unit: Identifier
    conversion: Conversion | None = None


class QuantityAxis(Contract):
    kind: Literal["quantity"]
    id: Identifier
    label: Text
    unit: Identifier
    alternatives: tuple[AlternateUnit, ...] = ()

    @model_validator(mode="after")
    def distinct_units(self) -> Self:
        unique([self.unit, *(a.unit for a in self.alternatives)], "unit")
        return self


class CategoryAxis(Contract):
    kind: Literal["category"]
    id: Identifier
    label: Text
    allowed: tuple[Identifier, ...] = Field(min_length=1)


Axis = Annotated[QuantityAxis | CategoryAxis, Field(discriminator="kind")]


class Outcome(Contract):
    concept: Identifier
    unit: Identifier


class Predicate(Contract):
    id: Identifier
    label: Text
    kind: Kind
    roles: tuple[RoleSpec, ...] = Field(min_length=1)
    dimensions: tuple[Axis, ...] = ()
    outcomes: tuple[Outcome, ...] = ()
    requires_choice: bool = Field(default=False, strict=True)

    @model_validator(mode="after")
    def check_spec(self) -> Self:
        unique((r.role for r in self.roles), "role")
        unique((d.id for d in self.dimensions), "dimension")
        unique((o.concept for o in self.outcomes), "outcome")
        if (self.kind == "finding") != bool(self.outcomes):
            raise ValueError("only findings require measured outcomes")
        if self.requires_choice and self.kind != "step":
            raise ValueError("only a step can require a choice binding")
        if not any(r.minimum for r in self.roles):
            raise ValueError("a predicate needs a required participant")
        return self


class Domain(Contract):
    """A trusted, versioned configuration. Labels never identify a concept."""

    id: Identifier
    version: Text
    concepts: tuple[Concept, ...] = Field(min_length=1)
    predicates: tuple[Predicate, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_vocabulary(self) -> Self:
        unique((p.id for p in self.predicates), "predicate")
        unique((name for c in self.concepts for name in (c.id, *c.aliases)), "concept or alias")
        canonical = {c.id for c in self.concepts}
        for predicate in self.predicates:
            used = {o.concept for o in predicate.outcomes}
            for role in predicate.roles:
                used.update(role.allowed)
            for dimension in predicate.dimensions:
                if isinstance(dimension, CategoryAxis):
                    unique(dimension.allowed, "category")
                    used.update(dimension.allowed)
            if extra := used - canonical:
                raise ValueError(f"undeclared concepts {sorted(extra)}")
        return self
