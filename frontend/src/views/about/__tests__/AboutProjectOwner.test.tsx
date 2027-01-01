import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import en from "../../../i18n/en.json";
import fr from "../../../i18n/fr.json";

const site = vi.hoisted(() => ({ siteDisplayName: "AlgiaGraph" }));
vi.mock("../../../config/site", () => site);

import { AboutProjectView } from "../AboutProjectView";

afterEach(() => {
  site.siteDisplayName = "AlgiaGraph";
});

const visit = () =>
  render(
    <MemoryRouter>
      <AboutProjectView />
    </MemoryRouter>,
  );

it("says who is behind AlgiaGraph without naming an institution", () => {
  visit();
  const section = screen.getByRole("region", { name: /who is behind|owner_title/i });
  expect(section).toHaveTextContent(/individual project|owner_text/);
  expect(section).not.toHaveTextContent(/analgesia/i);
  for (const texts of [fr, en]) {
    expect(JSON.stringify(texts.about.project)).not.toMatch(/analgesia|edol|qolibri/i);
  }
});

it("does not make that statement for another deployment", () => {
  site.siteDisplayName = "HyphaGraph";
  visit();
  expect(screen.queryByText(/individual project|owner_text/)).toBeNull();
});

it.each([
  ["fr", fr],
  ["en", en],
])("never names DoloClic in the %s interface", (_, texts) => {
  expect(JSON.stringify(texts)).not.toMatch(/doloclic/i);
});
