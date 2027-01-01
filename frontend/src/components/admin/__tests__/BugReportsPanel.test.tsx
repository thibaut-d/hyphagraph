import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import {
  listBugReports,
  updateBugReport,
  type BugReportRead,
} from "../../../api/bugReport";
import { NotificationProvider } from "../../../notifications/NotificationContext";
import { OpenReportsContext } from "../../report/openReports";
import { BugReportsPanel } from "../BugReportsPanel";

vi.mock("../../../api/bugReport", () => ({
  listBugReports: vi.fn(),
  updateBugReport: vi.fn(),
}));

const long = "A long description. ".repeat(20) + "THE END";
const report: BugReportRead = {
  id: "1",
  user_id: null,
  origin: "reader",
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
  status: "new",
  internal_note: null,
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
    counts: { new: 58, in_progress: 2, fixed: 7, declined: 0 },
  });
  vi.mocked(updateBugReport).mockResolvedValue({ ...report, status: "fixed", resolved: true });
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
  expect(screen.getByText("New: 58")).toBeInTheDocument();
  expect(screen.getByText("Fixed: 7")).toBeInTheDocument();
});

it("never links an address that is not a web page", async () => {
  vi.mocked(listBugReports).mockResolvedValue({
    items: [{ ...report, page_url: "javascript:alert(1)", kind: null }],
    total: 1,
    open_count: 1,
    counts: { new: 1, in_progress: 0, fixed: 0, declined: 0 },
  });
  show();
  expect(await screen.findByText("javascript:alert(1)")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /javascript/ })).not.toBeInTheDocument();
  expect(screen.getByText("Unclassified")).toBeInTheDocument();
});

it("pages, then returns to the first page when a filter changes", async () => {
  show();
  fireEvent.click(await screen.findByRole("button", { name: /next page/i }));
  await waitFor(() => expect(lastQuery()).toMatchObject({ page: 2, status: "open" }));
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Kind" }));
  fireEvent.click(await screen.findByRole("option", { name: "Suggestion" }));
  await waitFor(() => expect(lastQuery()).toMatchObject({ page: 1, kind: "suggestion" }));
});

it("changes the status, then reloads the list and the navigation count", async () => {
  const refresh = vi.fn();
  render(
    <NotificationProvider>
      <OpenReportsContext.Provider value={refresh}>
        <BugReportsPanel />
      </OpenReportsContext.Provider>
    </NotificationProvider>,
  );
  const article = await screen.findByRole("article");
  fireEvent.mouseDown(within(article).getByRole("combobox", { name: "Status" }));
  fireEvent.click(await screen.findByRole("option", { name: "Not planned" }));
  await waitFor(() => expect(updateBugReport).toHaveBeenCalledWith("1", { status: "declined" }));
  await waitFor(() => expect(listBugReports).toHaveBeenCalledTimes(2));
  expect(refresh).toHaveBeenCalledOnce();
});

it("keeps an unsaved note when saving fails", async () => {
  vi.mocked(updateBugReport).mockRejectedValue(new Error("offline"));
  show();
  const save = await screen.findByRole("button", { name: "Save note" });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Internal note"), { target: { value: "Check table 2" } });
  fireEvent.click(save);
  await waitFor(() =>
    expect(updateBugReport).toHaveBeenCalledWith("1", { internal_note: "Check table 2" }),
  );
  expect((await screen.findAllByRole("alert")).length).toBeGreaterThan(0);
  expect(screen.getByLabelText("Internal note")).toHaveValue("Check table 2");
});

it("labels and filters the reports written with an AI", async () => {
  show();
  await screen.findByText("Which exercise?");
  expect(screen.queryByText("Reported with an AI")).not.toBeInTheDocument();
  vi.mocked(listBugReports).mockResolvedValue({
    items: [{ ...report, origin: "ai_assisted" }],
    total: 1,
    open_count: 1,
    counts: { new: 1, in_progress: 0, fixed: 0, declined: 0 },
  });
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Origin" }));
  fireEvent.click(screen.getByRole("option", { name: "With an AI" }));
  expect(await screen.findByText("Reported with an AI")).toBeInTheDocument();
  expect(lastQuery()).toMatchObject({ origin: "ai_assisted", page: 1 });
});
