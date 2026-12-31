export type RecordedNotes = string | Record<string, string> | null | undefined;

/**
 * Work labels and revision ids written by review batches. They help an audit,
 * not a reader: only these exact forms are hidden, and never on the relation page.
 */
const WORK_LABEL = String.raw`(?:PERS|PAIN-MA|FA|JAN-REV)-\d+[a-z]?(?:-[A-Z]+)*`;
const REVISION_ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const REVISION_SENTENCE = new RegExp(
  `(?:Previous revision ${REVISION_ID} kept in history|Révision précédente ${REVISION_ID} conservée dans l['’]historique)\\.`,
  "g",
);
const BRACKETED_LABEL = new RegExp(String.raw`\s*\(${WORK_LABEL}\)`, "g");
const LEADING_LABEL = new RegExp(String.raw`(^|\s)${WORK_LABEL} ?:\s`, "g");

function withoutWorkLabels(text: string): string {
  return text
    .replace(REVISION_SENTENCE, "")
    .replace(BRACKETED_LABEL, "")
    .replace(LEADING_LABEL, "$1")
    .replace(/ {2,}/g, " ")
    .trim();
}

/**
 * The note in the reader's language, and the English original when it differs.
 * Most notes exist in English only, and a French note may hold just an added
 * explanation: the original must stay visible or its figures would be lost.
 */
export function readNotes(
  notes: RecordedNotes,
  language: string,
): { text: string; original?: string } | null {
  if (!notes) return null;
  if (typeof notes === "string") return notes.trim() ? { text: notes.trim() } : null;

  const local = notes[language.split("-")[0]]?.trim();
  const english = notes.en?.trim();
  const text = local || english || Object.values(notes).find((value) => value?.trim())?.trim();
  if (!text) return null;
  return local && english && english !== local ? { text, original: english } : { text };
}

/** The same note for reading screens; the relation page keeps the full record. */
export function readableNotes(
  notes: RecordedNotes,
  language: string,
): { text: string; original?: string } | null {
  const note = readNotes(notes, language);
  const text = note && withoutWorkLabels(note.text);
  if (!text) return null;
  const original = note.original && withoutWorkLabels(note.original);
  return original ? { text, original } : { text };
}
