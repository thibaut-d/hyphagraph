import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { EntityAISynthesisBlock } from "../EntityAISynthesisBlock";
import { NotificationProvider } from "../../../notifications/NotificationContext";
import type { EntityRead } from "../../../types/entity";

vi.mock("../../../api/inferences", () => ({
  generateEntityAISynthesis: vi.fn(),
}));

const entity = { id: "e1", slug: "fibromyalgia" } as EntityRead;

function renderBlock(props: { hasInference: boolean; inferenceLoading?: boolean }) {
  render(
    <NotificationProvider>
      <EntityAISynthesisBlock entity={entity} scopeFilter={{}} {...props} />
    </NotificationProvider>,
  );
  return screen.getByRole("button", { name: /Generate AI synthesis/ });
}

describe("EntityAISynthesisBlock", () => {
  it("explains why generation waits while the computed reading loads", () => {
    const button = renderBlock({ hasInference: false, inferenceLoading: true });
    expect(button).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(/Loading the computed relationships/);
    expect(screen.queryByText(/No computed relationships are available yet/)).not.toBeInTheDocument();
  });

  it("says there is nothing to synthesise once loaded without relations", () => {
    const button = renderBlock({ hasInference: false, inferenceLoading: false });
    expect(button).toBeDisabled();
    expect(screen.getByText(/No computed relationships are available yet/)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("enables generation once the computed reading is there", () => {
    const button = renderBlock({ hasInference: true, inferenceLoading: false });
    expect(button).toBeEnabled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
