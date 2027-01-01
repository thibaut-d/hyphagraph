import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { getCaptcha, submitBugReport, type ReportSubject } from "../../api/bugReport";
import { ErrorCode, ParsedAppError } from "../../utils/errorHandler";
import { BugReportDialog } from "../BugReportDialog";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
// The shared mock leaves {{placeholders}} as they are; the calculation must be readable here.
vi.mock("react-i18next", () => {
  const t = (_key: string, text: string, values: Record<string, string> = {}) =>
    text.replace(/{{(\w+)}}/g, (_, name) => values[name]);
  return {
    useTranslation: () => ({ t, i18n: { language: "en" } }),
    initReactI18next: { type: "3rdParty", init: () => {} },
  };
});
vi.mock("../../auth/AuthContext", () => ({ useAuthContext: () => auth }));
vi.mock("../../api/bugReport", () => ({ getCaptcha: vi.fn(), submitBugReport: vi.fn() }));

const subject: ReportSubject = {
  type: "consultation",
  id: "fibromyalgia-exercise",
  version: "abc",
  title: "Which exercise?",
};
const write = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const send = () => fireEvent.click(screen.getByRole("button", { name: /submit report/i }));
const rejected = (code: ErrorCode, field?: string) =>
  new ParsedAppError({ code, field, userMessage: "x", developerMessage: "x" });

describe("BugReportDialog", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.user = null;
    vi.mocked(getCaptcha).mockResolvedValue({ token: "t1", question: "1 + 1" });
  });

  it("clears stale captcha state when a reopened dialog fails to load a new challenge", async () => {
    vi.mocked(getCaptcha)
      .mockResolvedValueOnce({ token: "captcha-1", question: "1 + 1" })
      .mockRejectedValueOnce(new Error("load failed"));

    const { rerender } = render(<BugReportDialog open={true} onClose={() => {}} />);
    expect(await screen.findByLabelText("What is 1 + 1?")).toBeInTheDocument();

    rerender(<BugReportDialog open={false} onClose={() => {}} />);
    rerender(<BugReportDialog open={true} onClose={() => {}} />);

    expect(
      await screen.findByText("Could not load CAPTCHA. Please try again."),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("What is 1 + 1?")).not.toBeInTheDocument();
    expect(screen.getByText("Loading CAPTCHA…")).toBeInTheDocument();
  });

  it.each([
    ["finishes loading", null, { id: "u" }],
    ["expires", { id: "u" }, null],
  ])("keeps what was typed when the session %s", async (_case, before, after) => {
    auth.user = before;
    vi.mocked(submitBugReport).mockResolvedValue({} as never);
    const dialog = () => <BugReportDialog open onClose={() => {}} />;
    const { rerender } = render(dialog());
    fireEvent.click(screen.getByRole("radio", { name: "Bug" }));
    write(/your message/i, "The menu could be shorter");
    write(/email/i, "reader@example.org");
    await waitFor(() => expect(getCaptcha).toHaveBeenCalledTimes(before ? 0 : 1));

    auth.user = after;
    rerender(dialog());

    expect(screen.getByRole("radio", { name: "Bug" })).toBeChecked();
    expect(screen.getByLabelText(/your message/i)).toHaveValue("The menu could be shorter");
    expect(screen.getByLabelText(/email/i)).toHaveValue("reader@example.org");
    if (after) expect(screen.queryByLabelText(/What is \d/)).not.toBeInTheDocument();
    else fireEvent.change(await screen.findByLabelText("What is 1 + 1?"), { target: { value: "2" } });
    send();
    await waitFor(() => expect(submitBugReport).toHaveBeenCalledOnce());
    const sent = vi.mocked(submitBugReport).mock.calls[0][0];
    if (after) expect(sent).not.toHaveProperty("captcha_token");
    else expect(sent).toMatchObject({ captcha_token: "t1", captcha_answer: "2" });
  });

  it("marks a report prepared with an assistant and asks to check it", async () => {
    auth.user = { id: "u" };
    vi.mocked(submitBugReport).mockResolvedValue({} as never);
    render(<BugReportDialog open onClose={() => {}} subject={subject} origin="ai_assisted" />);
    expect(screen.getByText(/Paste the text prepared by your assistant/)).toBeInTheDocument();
    write(/your message/i, "The direction contradicts the abstract");
    send();
    await waitFor(() => expect(submitBugReport).toHaveBeenCalledOnce());
    expect(vi.mocked(submitBugReport).mock.calls[0][0]).toMatchObject({ origin: "ai_assisted", subject });
  });

  it("asks for a kind before sending a report opened from the menu", async () => {
    auth.user = { id: "u" };
    vi.mocked(submitBugReport).mockResolvedValue({} as never);
    render(<BugReportDialog open onClose={() => {}} />);
    write(/your message/i, "The menu could be shorter");
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose what your message is about.");
    expect(submitBugReport).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("radio", { name: "Suggestion" }));
    send();
    await waitFor(() => expect(submitBugReport).toHaveBeenCalledOnce());
    expect(vi.mocked(submitBugReport).mock.calls[0][0]).toMatchObject({
      kind: "suggestion",
      contact_email: undefined,
      subject: undefined,
    });
    // The former API refuses unknown fields: a tab open during a release must still report.
    expect(JSON.stringify(vi.mocked(submitBugReport).mock.calls[0][0])).not.toContain("origin");
    expect(getCaptcha).not.toHaveBeenCalled();
  });

  it("sends the reading, its version and the contact address", async () => {
    vi.mocked(submitBugReport).mockResolvedValue({} as never);
    render(<BugReportDialog open onClose={() => {}} subject={subject} />);
    expect(screen.getByText("Which exercise?")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Inaccurate content" })).toBeChecked();
    fireEvent.change(await screen.findByLabelText("What is 1 + 1?"), { target: { value: "2" } });
    write(/your message/i, "The duration is wrong");
    write(/email for a reply/i, " doctor@example.com ");
    send();
    expect(await screen.findByText(/thank you/i)).toBeInTheDocument();
    expect(vi.mocked(submitBugReport).mock.calls[0][0]).toMatchObject({
      kind: "content",
      message: "The duration is wrong",
      contact_email: "doctor@example.com",
      subject,
      captcha_token: "t1",
      captcha_answer: "2",
      page_url: window.location.href,
    });
  });

  it("keeps the message and loads a new calculation after a wrong answer", async () => {
    vi.mocked(getCaptcha)
      .mockResolvedValueOnce({ token: "t1", question: "1 + 1" })
      .mockResolvedValueOnce({ token: "t2", question: "3 + 4" });
    vi.mocked(submitBugReport).mockRejectedValue(
      rejected(ErrorCode.VALIDATION_ERROR, "captcha_answer"),
    );
    render(<BugReportDialog open onClose={() => {}} subject={subject} />);
    fireEvent.change(await screen.findByLabelText("What is 1 + 1?"), { target: { value: "3" } });
    write(/your message/i, "The duration is wrong");
    send();
    expect(await screen.findByLabelText("What is 3 + 4?")).toHaveValue("");
    expect(screen.getByRole("alert")).toHaveTextContent("Check the calculation");
    expect(screen.getByLabelText(/your message/i)).toHaveValue("The duration is wrong");
  });

  it.each([
    [rejected(ErrorCode.RATE_LIMIT_EXCEEDED), "Too many reports"],
    [rejected(ErrorCode.VALIDATION_ERROR, "body.contact_email"), "Check the email address"],
    [new Error("network"), "Failed to submit report"],
  ])("explains why sending failed (%#)", async (error, text) => {
    auth.user = { id: "u" };
    vi.mocked(submitBugReport).mockRejectedValue(error);
    render(<BugReportDialog open onClose={() => {}} subject={subject} />);
    write(/your message/i, "The duration is wrong");
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });
});
