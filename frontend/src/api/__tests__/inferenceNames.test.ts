import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "../client";
import { getInferenceDetailForEntity, getInferenceForEntity } from "../inferences";

vi.mock("../client", () => ({ apiFetch: vi.fn() }));

const relation = () => ({ id: "r1", roles: [{ entity_id: "e1", role_type: "target" }, { entity_id: "e2", role_type: "agent" }] });
const entity_names = { e1: { fr: "Somnolence" } };

describe("names sent once with a reading", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("reach every copy of a role in the detail", async () => {
    vi.mocked(apiFetch).mockResolvedValue({
      entity_names,
      relations_by_kind: { causes: [relation()] },
      evidence_items: [relation()],
      disagreement_groups: [{ supporting: [relation()], contradicting: [relation()] }],
    });
    const detail = await getInferenceDetailForEntity("tramadol");
    const [group] = detail.disagreement_groups;
    for (const row of [detail.relations_by_kind.causes[0], detail.evidence_items[0], group.supporting[0], group.contradicting[0]]) {
      expect(row.roles.map((role) => role.display_names)).toEqual([{ fr: "Somnolence" }, undefined]);
    }
  });

  it("leave a reading without names unchanged", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ relations_by_kind: { causes: [relation()] } });
    const reading = await getInferenceForEntity("tramadol");
    expect(reading.relations_by_kind.causes[0].roles[0].display_names).toBeUndefined();
  });
});
