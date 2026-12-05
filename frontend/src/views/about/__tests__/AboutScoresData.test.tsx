import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AboutScoresView } from "../AboutScoresView";
import { AboutDataView } from "../AboutDataView";
import { computeReading } from "../../../components/about/scoreMath";

vi.mock("../../../api/sources", () => ({ listSources: () => Promise.resolve({ total: 654, items: [] }) }));
vi.mock("../../../api/relations", () => ({ listRelations: () => Promise.resolve({ total: 6019, items: [] }) }));
vi.mock("../../../api/entities", () => ({ listEntities: () => Promise.reject(new Error("down")) }));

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
