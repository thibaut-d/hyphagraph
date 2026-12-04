import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { SmartDiscoveryResultsSection } from "../SmartDiscoveryResultsSection";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string | Record<string, unknown>) =>
      typeof fallback === "string" ? fallback : key,
  }),
}));

const baseProps = {
  results: [],
  totalFound: 0,
  maxResults: 20,
  selectedPmids: new Set<string>(),
  selectedCount: 0,
  notImportedCount: 0,
  alreadyImportedCount: 0,
  importing: false,
  importError: null,
  importSuccess: null,
  onToggleSelect: () => {},
  onSelectAll: () => {},
  onImport: () => {},
  getQualityLabel: () => "",
  getQualityColor: () => "info" as const,
};

describe("SmartDiscoveryResultsSection", () => {
  it("says that nothing matched after a search without results", () => {
    render(<SmartDiscoveryResultsSection {...baseProps} queryUsed="fibromyalgia AND sleep" />);
    expect(screen.getByRole("status")).toHaveTextContent("No source found for this search.");
    expect(screen.getByText("fibromyalgia AND sleep")).toBeInTheDocument();
  });

  it("shows nothing before any search", () => {
    const { container } = render(<SmartDiscoveryResultsSection {...baseProps} queryUsed="" />);
    expect(container).toBeEmptyDOMElement();
  });
});
