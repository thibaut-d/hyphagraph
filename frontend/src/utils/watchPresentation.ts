import type { TFunction } from "i18next";

import { participantName } from "./claimPresentation";

/** Name of a subject at the start of a line. */
export function subjectLabel(subject: { slug: string; display_names: Record<string, string> }, language: string) {
  const name = participantName(
    { entity_id: subject.slug, role_type: "", entity_slug: subject.slug, display_names: subject.display_names }, language,
  );
  // "mTOR" and "CBD" keep their case.
  return /^\p{Ll}{2}/u.test(name) ? name[0].toLocaleUpperCase(language) + name.slice(1) : name;
}

/** Type of study in words. A withdrawn study has its own notice. */
export function designLabel(design: string | null | undefined, t: TFunction): string | null {
  if (!design || design === "withdrawn") return null;
  return t(`watch.design.${design}`, { defaultValue: design.replace(/_/g, " ") });
}

/** A day without a time is read at noon, so that no time zone moves it. */
export function watchDate(value: string): Date {
  return new Date(value.length === 10 ? `${value}T12:00` : value);
}
