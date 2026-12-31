import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { ReportContent } from "../ReportContent";
import { ReportContext } from "../reportContext";

const subject = { type: "finding", id: "r1", version: "v2", title: "Study" } as const;

it("opens the report with the exact reading", () => {
  const open = vi.fn();
  render(
    <ReportContext.Provider value={open}>
      <ReportContent {...subject} />
    </ReportContext.Provider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Report an error" }));
  expect(open).toHaveBeenCalledWith(subject);
});

it("stays hidden outside the application shell", () => {
  const { container } = render(<ReportContent {...subject} />);
  expect(container).toBeEmptyDOMElement();
});
