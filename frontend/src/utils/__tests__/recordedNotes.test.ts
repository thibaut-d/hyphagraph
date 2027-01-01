import { describe, expect, it } from "vitest";
import { readableNotes, readNotes } from "../recordedNotes";
import { formatRelationContext } from "../relationPresentation";

const notes = { en: "59/107 vs 28/93; P = 0.12.", fr: "Résultat non concluant." };

describe("readNotes", () => {
  it("puts the reader's language first and keeps the English original", () => {
    expect(readNotes(notes, "fr")).toEqual({ text: notes.fr, original: notes.en });
    expect(readNotes(notes, "fr-FR")).toEqual({ text: notes.fr, original: notes.en });
  });

  it("does not add another language for an English reader", () => {
    expect(readNotes(notes, "en")).toEqual({ text: notes.en });
  });

  it("falls back to the language that was recorded", () => {
    expect(readNotes({ en: notes.en }, "fr")).toEqual({ text: notes.en });
    expect(readNotes({ en: "", fr: notes.fr }, "en")).toEqual({ text: notes.fr });
    expect(readNotes("Plain note", "fr")).toEqual({ text: "Plain note" });
  });

  it("returns nothing for an absent or empty note", () => {
    expect(readNotes(null, "fr")).toBeNull();
    expect(readNotes({}, "fr")).toBeNull();
    expect(readNotes({ en: " " }, "fr")).toBeNull();
  });
});

describe("readableNotes", () => {
  const id = "a0ef5b7d-9d3b-4cfe-8d43-56f90e9f3509";
  const read = (text: string) => readableNotes(text, "en")?.text;

  it("hides work labels and revision ids in both languages", () => {
    const recorded = {
      en: `RR 1.21 (0.95 to 1.54). PERS-01-CORPUS-NEURO: The source is inconclusive. Previous revision ${id} kept in history.`,
      fr: `PERS-01-CORPUS-NEURO : La source est non concluante. Révision précédente ${id} conservée dans l'historique.`,
    };
    expect(readableNotes(recorded, "fr")).toEqual({
      text: "La source est non concluante.",
      original: "RR 1.21 (0.95 to 1.54). The source is inconclusive.",
    });
    expect(readNotes(recorded, "fr")?.text).toBe(recorded.fr);
  });

  it("keeps who reviewed the finding and why", () => {
    expect(read(`Re-encoded by Claude Code review (PAIN-MA-93): harm finding. Previous revision ${id} kept in history.`))
      .toBe("Re-encoded by Claude Code review: harm finding.");
  });

  it("leaves other identifiers, figures and scientific names alone", () => {
    for (const text of [
      `First closed as a duplicate of ${id}, which records the same finding.`,
      "SF-36: no difference (P = 0.12; 95% CI -4.1 to 2.0).",
      "Trial NCT-01234567: IL-6 (TNF-1) unchanged.",
    ]) expect(read(text)).toBe(text);
  });

  it("shows nothing when only the revision id was recorded", () => {
    expect(readableNotes(`Previous revision ${id} kept in history.`, "en")).toBeNull();
  });
});

describe("formatRelationContext", () => {
  it("summarises the note in one language instead of joining both", () => {
    expect(formatRelationContext({ kind: "causes", roles: [], scope: null, notes }, (key) => key, "fr")).toEqual([notes.fr]);
    expect(formatRelationContext({ kind: "causes", roles: [], scope: null, notes }, (key) => key, "en")).toEqual([notes.en]);
  });
});
