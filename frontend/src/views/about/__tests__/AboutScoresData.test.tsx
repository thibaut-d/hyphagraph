import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AboutScoresView } from "../AboutScoresView";
import { AboutDataView } from "../AboutDataView";
import { computeReading } from "../../../components/about/scoreMath";

vi.mock("../../../api/sources", () => ({ listSources: () => Promise.resolve({ total: 654, items: [] }) }));
vi.mock("../../../api/relations", () => ({ listRelations: () => Promise.resolve({ total: 6019, items: [] }) }));
const example = vi.hoisted(() => ({ available: false, withinGroup: 1 }));
vi.mock("../../../api/entities", () => ({
  listEntities: () => Promise.reject(new Error("down")),
  getEntity: () => (example.available ? Promise.resolve({ id: "fibro-id" }) : Promise.reject(new Error("missing"))),
}));
vi.mock("../../../api/explanations", () => ({
  getExplanation: () =>
    Promise.resolve({
      claim: {
        comparator_category: "unspecified",
        finding_count: 2,
        within_group_count: example.withinGroup,
        score: 1,
        confidence: 0.86,
        disagreement: 0,
        participants: [
          { role_type: "agent", entity_slug: "ba-duan-jin", display_names: { en: "Ba-Duan-Jin" } },
          { role_type: "target", entity_slug: "pain", display_names: { en: "Pain" } },
          { role_type: "condition", entity_slug: "fibromyalgia", display_names: { en: "Fibromyalgia" } },
        ],
      },
      source_chain: [
        { relation_id: "r1", source_title: "Trial one", source_year: 2019, contribution_percentage: 36.36 },
        { relation_id: "r2", source_title: "Trial two", contribution_percentage: 63.64, within_group: true },
      ],
    }),
}));

describe("score formulas", () => {
  it("matches the engine: score, confidence and disagreement", () => {
    const r = computeReading([
      { weight: 0.72, direction: 1 },
      { weight: 0.9, direction: 1 },
      { weight: 0.45, direction: -1 },
      { weight: 0.3, direction: 0 },
    ]);
    expect(r.score).toBeCloseTo(1.17 / 2.37, 6);
    expect(r.confidence).toBeCloseTo(1 - Math.exp(-2.37), 6);
    expect(r.disagreement).toBeCloseTo(1 - 1.17 / 2.07, 6);
  });

  it("has no score without weight, and no disagreement when all agree", () => {
    expect(computeReading([{ weight: 0, direction: 1 }]).score).toBeNull();
    expect(computeReading([{ weight: 0.5, direction: 1 }, { weight: 0.2, direction: 1 }]).disagreement).toBe(0);
  });
});

describe("About — scores, real example", () => {
  it("shows a live claim with the weight of each source", async () => {
    example.available = true;
    render(<MemoryRouter><AboutScoresView /></MemoryRouter>);
    const box = await screen.findByTestId("about-scores-example");
    expect(within(box).getByText("Ba-Duan-Jin → Pain")).toBeInTheDocument();
    expect(within(box).getByText("+1.00")).toBeInTheDocument();
    expect(within(box).getByText("36.4%")).toBeInTheDocument();
    expect(within(box).getByText(/comparator is not stated/i)).toBeInTheDocument();
    expect(within(box).getByText(/change within one group/i)).toBeInTheDocument();
    expect(within(box).getByText(/count for half/i)).toBeInTheDocument();
    expect(within(box).getByRole("link", { name: /detail of the computation/i })).toHaveAttribute("href", "/entities/fibromyalgia/claims/2dd1e07912acf6f3");
    example.available = false;
  });

  it("says one group instead of a missing comparator when every result is one", async () => {
    Object.assign(example, { available: true, withinGroup: 2 });
    render(<MemoryRouter><AboutScoresView /></MemoryRouter>);
    const box = await screen.findByTestId("about-scores-example");
    expect(within(box).getByText("result within one group")).toBeInTheDocument();
    expect(within(box).queryByText(/comparator (is )?not stated/i)).not.toBeInTheDocument();
    Object.assign(example, { available: false, withinGroup: 1 });
  });

  it("hides the example when the claim is missing", async () => {
    render(<MemoryRouter><AboutScoresView /></MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId("about-scores")).toBeInTheDocument());
    expect(screen.queryByTestId("about-scores-example")).not.toBeInTheDocument();
  });
});

describe("About — scores", () => {
  it("updates the figures when a study changes direction", () => {
    render(<MemoryRouter><AboutScoresView /></MemoryRouter>);
    const reading = screen.getByTestId("about-score-reading");
    expect(within(reading).getByText("+0.49")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "For" })[2]);
    // Trial C now supports: everything points the same way
    expect(within(reading).getByText("0%")).toBeInTheDocument();
    expect(within(reading).getByText("+0.87")).toBeInTheDocument();
  });

  it("says what the score is not", () => {
    render(<MemoryRouter><AboutScoresView /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /what the score is not/i })).toBeInTheDocument();
  });
});

describe("About — data", () => {
  it("shows live counts, and a dash when a count fails", async () => {
    render(<MemoryRouter><AboutDataView /></MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId("about-count-sources")).toHaveTextContent("654"));
    expect(screen.getByTestId("about-count-relations")).toHaveTextContent("6,019");
    await waitFor(() => expect(screen.getByTestId("about-count-entities")).toHaveTextContent("–"));
  });
});
