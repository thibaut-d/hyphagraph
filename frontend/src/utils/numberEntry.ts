export type NumberProblem = "unreadable" | "ambiguous" | "whole" | "range";

export interface NumberLimits {
  min?: number;
  max?: number;
  whole?: boolean;
}

/** Reads a number as people write it: 2,5 and 2.5 are the same. Never guesses. */
export function readNumber(
  text: string, language: string, { min = -1e9, max = 1e9, whole = false }: NumberLimits = {},
): { value: number | null; problem?: NumberProblem } {
  const typed = text.trim().replace(/^[\u2212\u2013]/, "-");
  if (!typed) return { value: null };
  // In English 1,234 may be a thousand: 1.234 must not be recorded in its place.
  if (!language.startsWith("fr") && /^-?[1-9]\d{0,2},\d{3}$/.test(typed)) return { value: null, problem: "ambiguous" };
  if (!/^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(typed)) return { value: null, problem: "unreadable" };
  const value = Number(typed.replace(",", "."));
  if (whole && !Number.isInteger(value)) return { value: null, problem: "whole" };
  if (value < min || value > max || (value > 0 && value < 1e-9)) return { value: null, problem: "range" };
  return { value };
}

export function writeNumber(value: number | null, language: string): string {
  if (value === null) return "";
  return value.toLocaleString(language.startsWith("fr") ? "fr" : "en", { useGrouping: false, maximumFractionDigits: 12 });
}

/** Rounded for reading, with a real minus sign. */
export function showNumber(value: number, language: string, digits = 2): string {
  const rounded = Number(value.toFixed(digits)) || 0; // no "-0.00"
  return rounded.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .replace("-", "\u2212");
}
