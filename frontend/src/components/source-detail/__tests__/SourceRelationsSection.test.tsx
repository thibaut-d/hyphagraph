import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import i18n from "../../../i18n";

import { SourceRelationsSection } from "../SourceRelationsSection";
import type { RelationRead } from "../../../types/relation";
import { resultLinks } from "virtual:study-catalogue";
import { practicePath } from "../../research/practiceNav";

function makeRelation(overrides: Partial<RelationRead> = {}): RelationRead {
  return {
    id: "relation-1",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
    source_id: "source-1",
    kind: "treats",
    direction: "supports",
    confidence: 0.8,
    scope: null,
    notes: null,
    created_with_llm: null,
    status: "confirmed",
    llm_review_status: null,
    roles: [
      {
        id: "role-1",
        relation_revision_id: "revision-1",
        entity_id: "entity-1",
        entity_slug: "aspirin",
        role_type: "subject",
      },
    ],
    ...overrides,
  };
}

vi.unmock("react-i18next");

describe("SourceRelationsSection", () => {
  it.each([["fr", "Lire la synthèse"], ["en", "Read the summary"]])(
    "only links the exact source and relation revision to its reading in %s",
    async (language, label) => {
      await i18n.changeLanguage(language);
      const [id, link] = Object.entries(resultLinks)[0];
      const role = { ...makeRelation().roles[0], relation_revision_id: link.revision };
      const current = makeRelation({ id, source_id: link.sourceId, roles: [role] });
      for (const row of [
        current,
        { ...current, source_id: "unrelated" },
        { ...current, roles: [] },
        { ...current, roles: [role, { ...role, id: "another", relation_revision_id: "newer" }] },
      ]) {
        const view = render(
          <MemoryRouter>
            <SourceRelationsSection relations={[row]} relationsError={null} highlightedRelationId={id} />
          </MemoryRouter>,
        );
        const back = screen.queryByRole("link", { name: label });
        if (row === current) expect(back).toHaveAttribute("href", practicePath(link.area, link.id));
        else expect(back).toBeNull();
        view.unmount();
      }
    },
  );

  afterEach(async () => {
    cleanup();
    await i18n.changeLanguage("en");
  });

  it.each([
    ["fr", "Énoncé", "Votre sélection · Énoncé", "Soutient", "Neutre", "Effet thérapeutique étudié"],
    ["en", "Statement", "Your selection · Statement", "Supports", "Neutral", "Treats"],
  ])("localizes the other kind without changing targets or filters in %s", async (language, label, title, supports, neutral, treats) => {
    await i18n.changeLanguage(language);
    const target = makeRelation({ kind: "other", direction: null, notes: "HAS · R.106" });
    render(
      <MemoryRouter>
        <SourceRelationsSection
          relations={[target, makeRelation({ id: "relation-2" })]}
          relationsError={null}
          highlightedRelationId={target.id}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: new RegExp(label) })).toHaveAttribute("aria-expanded", "true");
    const link = screen.getByRole("link", { name: label });
    expect(link).toHaveAttribute("href", "/relations/relation-1");
    expect(link.closest("li")).toHaveAttribute("data-highlighted", "true");
    expect(screen.getByText("HAS · R.106")).toBeInTheDocument();
    expect(screen.queryByText("other")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: supports }));
    expect(screen.queryByRole("link", { name: label })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: treats })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: neutral }));
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", "/relations/relation-1");
    expect(target.kind).toBe("other");
  });

  it.each([["fr", "Votre sélection"], ["en", "Your selection"]])(
    "links to the indexed locator and preserves the verification note in %s",
    async (language, selected) => {
      await i18n.changeLanguage(language);
      const locator = "HAS 2025 · R.106 · p. 30 · AE";
      const assertion = locator + " — Texte indexé — seconde partie.";
      const target = makeRelation({
        kind: "other", direction: null, scope: { guidance_key: "fm/R.106" },
        evidence_context: { assertion_text: assertion },
        notes: assertion + " · Indexation automatique à vérifier.",
      });
      render(
        <MemoryRouter>
          <SourceRelationsSection relations={[target]} relationsError={null} highlightedRelationId={target.id} />
        </MemoryRouter>,
      );
      expect(screen.getByText(selected)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: locator })).toHaveAttribute("href", "/relations/relation-1");
      expect(screen.getByText("Texte indexé — seconde partie. · Indexation automatique à vérifier.")).toBeInTheDocument();
      expect(screen.queryByText(/Autre relation|Other relation|evidence trace|trace des preuves/)).toBeNull();
    },
  );

  it("links relation rows to the relation detail page", () => {
    render(
      <MemoryRouter>
        <SourceRelationsSection
          relations={[makeRelation()]}
          relationsError={null}
          onDeleteRelation={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Treats" })).toHaveAttribute(
      "href",
      "/relations/relation-1",
    );
  });

  it("shows supporting statement context when a relation is highlighted", () => {
    render(
      <MemoryRouter>
        <SourceRelationsSection
          relations={[makeRelation({ notes: "A highlighted passage from the source." })]}
          relationsError={null}
          highlightedRelationId="relation-1"
          onDeleteRelation={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Your selection")).toBeInTheDocument();
    expect(screen.getByText("A highlighted passage from the source.")).toBeInTheDocument();
  });

  it.each([
    ["fr", "Affection", "Fibromyalgie", "Sujets abordés", "Hypnose"],
    ["en", "Condition", "Fibromyalgia", "Topics", "Hypnosis"],
  ])("labels the source participants in %s without changing their links", async (language, condition, name, topic, hypnosis) => {
    await i18n.changeLanguage(language);
    const relation = makeRelation({ kind: "other", direction: null });
    const base = relation.roles[0];
    relation.roles = [
      { ...base, role_type: "condition", entity_slug: "fibromyalgia", display_names: { en: "Fibromyalgia", fr: "Fibromyalgie" } },
      { ...base, id: "2", entity_id: "2", role_type: "target", entity_slug: "acupuncture", display_names: { en: "Acupuncture" } },
      { ...base, id: "3", entity_id: "3", role_type: "target", entity_slug: "hypnosis" },
    ];
    render(
      <MemoryRouter>
        <SourceRelationsSection relations={[relation]} relationsError={null} highlightedRelationId={relation.id} />
      </MemoryRouter>,
    );
    expect(screen.getByText(condition)).toBeInTheDocument();
    expect(screen.getByText(topic)).toBeInTheDocument();
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", "/entities/fibromyalgia");
    expect(screen.getByRole("link", { name: "Acupuncture" })).toHaveAttribute("href", "/entities/acupuncture");
    expect(screen.getByRole("link", { name: hypnosis })).toHaveAttribute("href", "/entities/hypnosis");
    expect(screen.queryByText(/\(Target\)|\(Condition\)/)).not.toBeInTheDocument();
  });

  it("keeps a readable link when only a slug or ID is available", () => {
    render(
      <MemoryRouter>
        <SourceRelationsSection
          relations={[
            makeRelation({
              roles: [
                {
                  id: "role-1",
                  relation_revision_id: "revision-1",
                  entity_id: "entity-1",
                  entity_slug: "aspirin",
                  role_type: "primary_agent",
                },
                {
                  id: "role-2",
                  relation_revision_id: "revision-1",
                  entity_id: "entity-2",
                  role_type: "target",
                },
              ],
            }),
          ]}
          relationsError={null}
          onDeleteRelation={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Aspirin" })).toHaveAttribute(
      "href",
      "/entities/aspirin",
    );
    expect(screen.getByRole("link", { name: "Name unavailable" })).toHaveAttribute(
      "href",
      "/entities/entity-2",
    );
    expect(screen.getByText("Main factor")).toBeInTheDocument();
    expect(screen.getByText("Topic")).toBeInTheDocument();
    expect(screen.queryByText("entity-2")).not.toBeInTheDocument();
  });

  it("shows summary counts, filter chips, and expandable kind groups", () => {
    render(
      <MemoryRouter>
        <SourceRelationsSection
          relations={[
            makeRelation({ id: "relation-1", kind: "treats", direction: "supports" }),
            makeRelation({ id: "relation-2", kind: "treats", direction: "contradicts", roles: [{ id: "role-2", relation_revision_id: "revision-2", entity_id: "entity-2", entity_slug: "ibuprofen", role_type: "subject" }] }),
            makeRelation({ id: "relation-3", kind: "prevents", direction: "neutral", roles: [{ id: "role-3", relation_revision_id: "revision-3", entity_id: "entity-3", entity_slug: "fever", role_type: "target" }] }),
          ]}
          relationsError={null}
          onDeleteRelation={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Summary")).toBeInTheDocument();
    expect(screen.getAllByText("1 Supports").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("1 Contradicts").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("1 Neutral").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Filter relations")).toBeInTheDocument();
    expect(screen.getAllByText("Prevents").length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "Contradicts" }));

    expect(screen.getByText("Ibuprofen")).toBeInTheDocument();
    expect(screen.queryByText("Fever")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    const preventsGroupToggle = screen.getByRole("button", { name: /prevents/i });
    fireEvent.click(preventsGroupToggle);

    expect(preventsGroupToggle).toHaveAttribute("aria-expanded", "false");
  });
});
