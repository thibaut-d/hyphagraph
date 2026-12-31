import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import {
  listBugReports,
  setBugReportResolved,
  type BugReportRead,
} from "../../../api/bugReport";
import { NotificationProvider } from "../../../notifications/NotificationContext";
import { BugReportsPanel } from "../BugReportsPanel";

vi.mock("../../../api/bugReport", () => ({
  listBugReports: vi.fn(),
  setBugReportResolved: vi.fn(),
}));

const long = "A long description. ".repeat(20) + "THE END";
const report: BugReportRead = {
  id: "1",
  user_id: null,
  user_email: null,
  kind: "content",
  message: long,
  contact_email: "doctor@example.com",
  language: "fr",
  subject_type: "consultation",
  subject_id: "exercise",
  subject_version: "abc",
  subject_title: "Which exercise?",
  page_url: "https://example.com/?facet=exercise",
  user_agent: "Test",
  created_at: "2026-12-31T12:00:00Z",
  resolved: false,
  resolved_at: null,
  resolved_by: null,
};
const show = () =>
  render(
    <NotificationProvider>
      <BugReportsPanel />
    </NotificationProvider>,
  );
const lastQuery = () => vi.mocked(listBugReports).mock.lastCall?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listBugReports).mockResolvedValue({
    items: [report],
    total: 60,
    open_count: 60,
    resolved_count: 7,
  });
  vi.mocked(setBugReportResolved).mockResolvedValue({ ...report, resolved: true });
});

it("shows the whole message, its reading, the contact and the real totals", async () => {
  show();
  expect(await screen.findByText(/THE END/)).toBeInTheDocument();
  expect(screen.getByText("consultation · exercise · abc")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "doctor@example.com" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: report.page_url! })).toHaveAttribute(
    "href",
    report.page_url,
  );
  expect(screen.getByText("Open: 60")).toBeInTheDocument();
  expect(screen.getByText("Resolved: 7")).toBeInTheDocument();
});

it("never links an address that is not a web page", async () => {
  vi.mocked(listBugReports).mockResolvedValue({
    items: [{ ...report, page_url: "javascript:alert(1)", kind: null }],
    total: 1,
    open_count: 1,
    resolved_count: 0,
  });
  show();
  expect(await screen.findByText("javascript:alert(1)")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /javascript/ })).not.toBeInTheDocument();
  expect(screen.getByText("Unclassified")).toBeInTheDocument();
});

it("pages, then returns to the first page when a filter changes", async () => {
  show();
  fireEvent.click(await screen.findByRole("button", { name: /next page/i }));
  await waitFor(() => expect(lastQuery()).toMatchObject({ page: 2, resolved: false }));
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Kind" }));
  fireEvent.click(await screen.findByRole("option", { name: "Suggestion" }));
  await waitFor(() => expect(lastQuery()).toMatchObject({ page: 1, kind: "suggestion" }));
});

it("closes a report and reloads the list", async () => {
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Mark as resolved" }));
  await waitFor(() => expect(setBugReportResolved).toHaveBeenCalledWith("1", true));
  await waitFor(() => expect(listBugReports).toHaveBeenCalledTimes(2));
});
