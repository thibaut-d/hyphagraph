import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { ChatView } from "../ChatView";
import { readConcepts } from "../../api/agent";
import type { Concepts } from "../../api/agent";

const notify = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock("../../notifications/NotificationContext", () => ({ useNotification: () => notify }));
vi.mock("../../api/agent", () => ({ readConcepts: vi.fn() }));
vi.mock("react-i18next", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-i18next")>();
  const { default: fr } = await import("../../i18n/fr.json");
  const instance = actual.getI18n?.() ?? (await import("i18next")).default.createInstance();
  await instance.init({ lng: "fr", resources: { fr: { translation: fr } }, interpolation: { escapeValue: false } });
  const t = instance.getFixedT("fr");
  return { ...actual, useTranslation: () => ({ t, i18n: instance }) };
});

const concept = (name: string) => ({ slug: name.toLowerCase(), name });
const none: Concepts = { concepts: [], ambiguous: [], ignored: [], nearby: [] };
const writeText = vi.fn();

const ask = async (question: string, wait = 600) => {
  fireEvent.change(screen.getByLabelText("Votre question"), { target: { value: question } });
  await act(async () => { await vi.advanceTimersByTimeAsync(wait); });
};
const copyButton = () => screen.getByRole("button", { name: "Copier pour mon IA" });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.mocked(readConcepts).mockResolvedValue(none);
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  render(<MemoryRouter><ChatView /></MemoryRouter>);
  return () => vi.useRealTimers();
});

describe("ChatView", () => {
  it("has exactly one copy button, unusable under two characters", async () => {
    expect(screen.getAllByRole("button", { name: /copier/i })).toHaveLength(1);
    expect(copyButton()).toBeDisabled();
    await ask("a");
    expect(copyButton()).toBeDisabled();
    expect(readConcepts).not.toHaveBeenCalled();
    await ask("ains");
    expect(copyButton()).toBeEnabled();
  });

  it("copies the prompt with the question", async () => {
    await ask("duloxétine et fibromyalgie");
    await act(async () => { fireEvent.click(copyButton()); });
    expect(writeText.mock.calls[0][0]).toContain("« duloxétine et fibromyalgie »");
    expect(notify.showSuccess).toHaveBeenCalledWith("Texte copié. Collez-le dans votre assistant.");
  });

  it("shows recognised, ambiguous and unused words after a pause in typing", async () => {
    vi.mocked(readConcepts).mockResolvedValue({
      concepts: [concept("Duloxétine")],
      ambiguous: [{ matched: "lombalgie", candidates: [concept("Mal de dos"), concept("Lombalgie basse")] }],
      ignored: ["fibromialgie"], nearby: [concept("Fibromyalgie")],
    });
    await ask("duloxétine", 300);
    expect(readConcepts).not.toHaveBeenCalled();
    await ask("duloxétine lombalgie fibromialgie");
    expect(readConcepts).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Reconnu : Duloxétine")).toBeInTheDocument();
    expect(screen.getByText(/« lombalgie » peut désigner : Mal de dos, Lombalgie basse/)).toBeInTheDocument();
    expect(screen.getByText("Non utilisé : fibromialgie")).toBeInTheDocument();
    expect(screen.getByText("Nom proche : Fibromyalgie")).toBeInTheDocument();
  });

  it("announces the answer, not each search", async () => {
    await ask("duloxétine", 0);
    expect(screen.getByText("Recherche des concepts…")).toBeVisible();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await ask("duloxétine");
    expect(screen.getByRole("status")).toHaveTextContent("Aucun concept reconnu");
  });

  it("drops the answer to a former question", async () => {
    let answer: (value: Concepts) => void = () => undefined;
    vi.mocked(readConcepts).mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
    await ask("duloxétine");
    vi.mocked(readConcepts).mockResolvedValue({ ...none, concepts: [concept("Migraine")] });
    await ask("migraine");
    await act(async () => { answer({ ...none, concepts: [concept("Duloxétine")] }); });
    expect(screen.getByText("Reconnu : Migraine")).toBeInTheDocument();
    expect(screen.queryByText("Reconnu : Duloxétine")).not.toBeInTheDocument();
  });

  it("says when nothing is recognised", async () => {
    await ask("capitale du Portugal");
    expect(screen.getByText(/Aucun concept reconnu/)).toBeInTheDocument();
  });

  it("still copies when the preview fails", async () => {
    vi.mocked(readConcepts).mockRejectedValue(new Error("down"));
    await ask("duloxétine");
    expect(screen.getByText(/L’aperçu est indisponible/)).toBeInTheDocument();
    await act(async () => { fireEvent.click(copyButton()); });
    expect(writeText).toHaveBeenCalled();
  });

  it("shows the prompt for manual copy when the clipboard is refused", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    await ask("duloxétine");
    await act(async () => { fireEvent.click(copyButton()); });
    expect((screen.getByLabelText("Texte pour votre IA") as HTMLTextAreaElement).value).toContain("« duloxétine »");
    const field = screen.getByLabelText<HTMLTextAreaElement>("Texte pour votre IA");
    expect(field).toHaveFocus();
    expect(field.selectionEnd - field.selectionStart).toBe(field.value.length);
    expect(notify.showError).toHaveBeenCalled();
  });

  it("gives the steps before the field", () => {
    const steps = screen.getByRole("list", { name: "Comment ça marche" });
    expect(steps.compareDocumentPosition(screen.getByLabelText("Votre question")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("copies the address of the MCP server, folded at first", async () => {
    const address = `${window.location.origin}/api/mcp`;
    expect(screen.queryByText(address)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /connecter votre assistant/ }));
    expect(screen.getByText(address)).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copier l’adresse" })); });
    expect(writeText).toHaveBeenCalledWith(address);
    expect(notify.showSuccess).toHaveBeenCalledWith("Adresse copiée.");
  });
});
