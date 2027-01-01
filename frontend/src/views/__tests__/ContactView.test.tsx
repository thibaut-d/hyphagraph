import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { getCaptcha, submitBugReport } from "../../api/bugReport";
import { ErrorCode, ParsedAppError } from "../../utils/errorHandler";
import { ContactView } from "../ContactView";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null, loading: false }));
vi.mock("react-i18next", () => {
  type Values = Record<string, string>;
  const t = (_key: string, text: string | Values, values: Values = {}) =>
    typeof text === "string"
      ? text.replace(/{{(\w+)}}/g, (_, name) => values[name])
      : text.defaultValue.replace(/{{(\w+)}}/g, (_, name) => text[name]);
  return {
    useTranslation: () => ({ t, i18n: { language: "fr-FR" } }),
    initReactI18next: { type: "3rdParty", init: () => {} },
  };
});
vi.mock("../../auth/AuthContext", () => ({ useAuthContext: () => auth }));
vi.mock("../../api/bugReport", () => ({ getCaptcha: vi.fn(), submitBugReport: vi.fn() }));

const write = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const send = () => fireEvent.click(screen.getByRole("button", { name: "Send" }));
const fill = async () => {
  write(/your email/i, " researcher@example.com ");
  write(/your message/i, "Could we work together?");
  fireEvent.change(await screen.findByLabelText("What is 1 + 1?"), { target: { value: "2" } });
};
const rejected = (code: ErrorCode, field?: string) =>
  new ParsedAppError({ code, field, userMessage: "x", developerMessage: "x" });

describe("ContactView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.user = null;
    vi.mocked(getCaptcha).mockResolvedValue({ token: "t1", question: "1 + 1" });
  });

  it("sends the message with the reply address and only what the page announces", async () => {
    vi.mocked(submitBugReport).mockResolvedValue({} as never);
    render(<ContactView />);
    await fill();
    send();
    expect(await screen.findByText(/reply by email\..*check your spam folder/i)).toBeInTheDocument();
    expect(vi.mocked(submitBugReport).mock.calls).toEqual([
      [
        {
          kind: "contact",
          message: "Could we work together?",
          contact_email: "researcher@example.com",
          language: "fr",
          captcha_token: "t1",
          captcha_answer: "2",
        },
      ],
    ]);
  });

  it("asks for a reply address before sending", async () => {
    render(<ContactView />);
    await fill();
    write(/your email/i, " ");
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter your email address");
    expect(submitBugReport).not.toHaveBeenCalled();
  });

  it("does not ask signed-in users for a calculation", async () => {
    auth.user = { id: "u" };
    vi.mocked(submitBugReport).mockResolvedValue({} as never);
    render(<ContactView />);
    write(/your email/i, "researcher@example.com");
    write(/your message/i, "Could we work together?");
    send();
    await waitFor(() => expect(submitBugReport).toHaveBeenCalledOnce());
    expect(vi.mocked(submitBugReport).mock.calls[0][0]).not.toHaveProperty("captcha_token");
    expect(getCaptcha).not.toHaveBeenCalled();
  });

  it("keeps the message and loads a new calculation after a wrong answer", async () => {
    vi.mocked(getCaptcha)
      .mockResolvedValueOnce({ token: "t1", question: "1 + 1" })
      .mockResolvedValueOnce({ token: "t2", question: "3 + 4" });
    vi.mocked(submitBugReport).mockRejectedValue(
      rejected(ErrorCode.VALIDATION_ERROR, "captcha_answer"),
    );
    render(<ContactView />);
    await fill();
    send();
    expect(await screen.findByLabelText("What is 3 + 4?")).toHaveValue("");
    expect(screen.getByRole("alert")).toHaveTextContent("Check the calculation");
    expect(screen.getByLabelText(/your message/i)).toHaveValue("Could we work together?");
  });

  it.each([
    [rejected(ErrorCode.RATE_LIMIT_EXCEEDED), "Too many messages"],
    [rejected(ErrorCode.VALIDATION_ERROR, "body.contact_email"), "Check your email address"],
    [new Error("network"), "could not be sent"],
  ])("explains why sending failed (%#)", async (error, text) => {
    vi.mocked(submitBugReport).mockRejectedValue(error);
    render(<ContactView />);
    await fill();
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });
});
