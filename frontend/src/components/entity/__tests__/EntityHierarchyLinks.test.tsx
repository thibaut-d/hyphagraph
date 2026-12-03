import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { EntityHierarchyLinks } from "../EntityHierarchyLinks";
import * as api from "../../../api/entities";

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: () => undefined },
  useTranslation: () => ({ t: (_k: string, d?: unknown) => (typeof d === "string" ? d : (d as { defaultValue?: string })?.defaultValue ?? _k) }),
}));

describe("EntityHierarchyLinks", () => {
  it("links parents and subtypes", async () => {
    vi.spyOn(api, "getEntityHierarchy").mockResolvedValue({
      entity_id: "1",
      parents: [{ link_id: "a", entity_id: "p", slug: "pain", origin: "consolidation" }],
      children: [{ link_id: "b", entity_id: "c", slug: "chronic-low-back-pain", origin: "consolidation" }],
    });
    render(<MemoryRouter><EntityHierarchyLinks entityId="1" /></MemoryRouter>);
    expect((await screen.findByText("pain")).closest("a")).toHaveAttribute("href", "/entities/pain");
    expect(screen.getByText("chronic low back pain")).toBeInTheDocument();
    expect(screen.getByText("Kind of:")).toBeInTheDocument();
  });

  it("renders nothing without links", async () => {
    const spy = vi.spyOn(api, "getEntityHierarchy").mockResolvedValue({ entity_id: "1", parents: [], children: [] });
    const { container } = render(<MemoryRouter><EntityHierarchyLinks entityId="1" /></MemoryRouter>);
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
