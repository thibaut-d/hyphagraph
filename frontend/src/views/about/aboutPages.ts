/**
 * Pages of the "About" section, in reading order, in two chapters: the essentials, then
 * a more advanced chapter. Each page links to the next one of its chapter.
 * Add a page here and in app/routes.tsx.
 */
export type AboutGroup = "basics" | "advanced";

export interface AboutPage {
  /** Path relative to /about ("" is the section's first page). */
  slug: string;
  labelKey: string;
  labelFallback: string;
  group: AboutGroup;
}

export const ABOUT_PAGES: AboutPage[] = [
  { slug: "", labelKey: "about.pages.why", labelFallback: "Why", group: "basics" },
  { slug: "how-it-works", labelKey: "about.pages.how", labelFallback: "How it works", group: "basics" },
  { slug: "physician", labelKey: "about.pages.physician", labelFallback: "Physician space", group: "basics" },
  { slug: "reading", labelKey: "about.pages.reading", labelFallback: "Reading a page", group: "basics" },
  { slug: "scores", labelKey: "about.pages.scores", labelFallback: "Scores", group: "basics" },
  { slug: "data", labelKey: "about.pages.data", labelFallback: "Data", group: "basics" },
  { slug: "project", labelKey: "about.pages.project", labelFallback: "The project", group: "basics" },
  { slug: "patients", labelKey: "about.pages.patients", labelFallback: "For patients", group: "basics" },
  { slug: "methods", labelKey: "about.pages.methods", labelFallback: "From RAG to hypergraph", group: "advanced" },
  { slug: "hypergraph", labelKey: "about.pages.hypergraph", labelFallback: "Understanding the hypergraph", group: "advanced" },
];

export const ABOUT_GROUPS: { id: AboutGroup; labelKey: string; labelFallback: string }[] = [
  { id: "basics", labelKey: "about.groups.basics", labelFallback: "The essentials" },
  { id: "advanced", labelKey: "about.groups.advanced", labelFallback: "Going further" },
];

export function aboutPath(page: AboutPage): string {
  return page.slug ? `/about/${page.slug}` : "/about";
}

export function pagesOf(group: AboutGroup): AboutPage[] {
  return ABOUT_PAGES.filter((page) => page.group === group);
}
