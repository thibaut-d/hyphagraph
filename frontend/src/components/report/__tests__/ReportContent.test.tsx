import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { MemoryRouter, useLocation } from "react-router-dom";

import { LinkedReport, ReportContent } from "../ReportContent";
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

const Address = () => <output>{useLocation().pathname + useLocation().search}</output>;
const visit = (address: string) => {
  const open = vi.fn();
  render(
    <MemoryRouter initialEntries={[address]}>
      <ReportContext.Provider value={open}>
        <LinkedReport {...subject} />
        <Address />
      </ReportContext.Provider>
    </MemoryRouter>,
  );
  return open;
};

it("opens once from the link an assistant gives, then leaves a plain address", () => {
  const open = visit("/sources/r1?relation=x&report=ai");
  expect(open).toHaveBeenCalledOnce();
  expect(open).toHaveBeenCalledWith(subject, "ai_assisted");
  expect(screen.getByRole("status")).toHaveTextContent("/sources/r1?relation=x");
  // A report opened by hand afterwards is the reader's own.
  fireEvent.click(screen.getByRole("button", { name: "Report an error" }));
  expect(open).toHaveBeenLastCalledWith(subject);
});

it.each(["/sources/r1", "/sources/r1?report=other"])("does not open by itself at %s", (address) => {
  expect(visit(address)).not.toHaveBeenCalled();
});
