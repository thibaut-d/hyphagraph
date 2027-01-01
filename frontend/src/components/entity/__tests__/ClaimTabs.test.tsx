import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import i18n from "../../../i18n";
import { EvidenceHeaderSection } from "../../evidence/EvidenceHeaderSection";
import { EntityPageHeader } from "../EntityPageHeader";

vi.unmock("react-i18next");

const base = "/entities/tramadol/claims/c1";
const tabs = () =>
  screen.getAllByRole("tab").map((tab) => [
    tab.textContent,
    tab.getAttribute("href"),
    tab.getAttribute("aria-selected"),
  ]);

describe("tabs under the title of one result", () => {
  beforeEach(async () => { await i18n.changeLanguage("fr"); });
  afterAll(async () => { await i18n.changeLanguage("en"); });

  it("stay on that result and mark its calculation page", () => {
    render(
      <MemoryRouter>
        <EntityPageHeader entityRef="tramadol" entityLabel="Tramadol" title="Tramadol cause somnolence" claimId="c1" activeTab="calculation" />
      </MemoryRouter>,
    );
    expect(tabs()).toEqual([
      ["Calcul et limites", base, "true"],
      ["Preuves", `${base}/evidence`, "false"],
    ]);
    expect(screen.getByRole("link", { name: "Tramadol" })).toHaveAttribute("href", "/entities/tramadol");
  });

  it("stay on that result from its evidence page", () => {
    render(
      <MemoryRouter>
        <EvidenceHeaderSection
          entityId="tramadol"
          entityLabel="tramadol"
          claim={{ id: "c1", label: "Tramadol cause somnolence" }}
          relationCount={1}
          onBack={() => {}}
        />
      </MemoryRouter>,
    );
    expect(tabs()).toEqual([
      ["Calcul et limites", base, "false"],
      ["Preuves", `${base}/evidence`, "true"],
    ]);
  });

  it("keep the four entity views on entity pages", () => {
    render(
      <MemoryRouter>
        <EntityPageHeader entityRef="tramadol" entityLabel="Tramadol" title="Tramadol" activeTab="overview" />
      </MemoryRouter>,
    );
    expect(tabs().map(([, href]) => href)).toEqual([
      "/entities/tramadol",
      "/entities/tramadol/synthesis",
      "/entities/tramadol/disagreements",
      "/entities/tramadol/evidence",
    ]);
  });
});
