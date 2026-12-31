import { describe, expect, it } from "vitest";

import type { RelationRead } from "../../types/relation";
import { relationContext } from "../relationContext";

const t = (key: string, options?: Record<string, unknown>) =>
  key === "claim.qualifier.severity" ? "sévérité" : String(options?.defaultValue ?? key);

const rows = (scope: Record<string, unknown>, roles: unknown[] = []) =>
  Object.fromEntries(
    relationContext({ scope, roles } as unknown as RelationRead, t, "fr").map(({ row, value }) => [row, value]),
  );

describe("relationContext", () => {
  it("does not repeat a comparator already written in full", () => {
    expect(rows({ comparator: "Placebo (saline at matched sites)", "subgroup.agent.control": "placebo" }))
      .toEqual({ comparator: "Placebo (saline at matched sites)" });
  });

  it("keeps a comparator detail that says something else", () => {
    expect(rows({ comparator: "Active control", "subgroup.comparator.control": "tricyclics" }))
      .toEqual({ comparator: "Active control ; tricyclics" });
    // "no placebo" is not "placebo": only the start of the wording counts.
    expect(rows({ comparator: "no placebo", "subgroup.agent.comparator": "placebo" }))
      .toEqual({ comparator: "no placebo ; placebo" });
  });

  it("files doses, follow-up and populations under their own heading", () => {
    expect(rows({
      "subgroup.agent.daily_dose": "400 mg/day",
      timeframe: "12 weeks",
      "subgroup.timeframe.follow_up": "long term",
      "subgroup.population.population": "elderly",
    })).toEqual({ dosage: "400 mg/day", timeframe: "12 weeks ; long term", population: "elderly" });
  });

  it("gathers the other details on one line, each with its name", () => {
    expect(rows({ "subgroup.analysis": "Arnold 2008", "subgroup.target.severity": "serious", "subgroup.agent.cycle_count": 3 }))
      .toEqual({ analysis: "Arnold 2008 ; sévérité: serious ; cycle count: 3" });
  });

  it("names the comparator entity when none is written", () => {
    expect(rows({}, [{ role_type: "control_group", entity_id: "e", entity_slug: "usual-care" }]))
      .toEqual({ comparator: "usual care" });
  });
});
