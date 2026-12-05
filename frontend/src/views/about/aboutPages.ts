/**
 * Pages of the "About" section, in reading order. Each page links to the next.
 * Add a page here and in app/routes.tsx.
 */
export interface AboutPage {
  /** Path relative to /about ("" is the section's first page). */
  slug: string;
  labelKey: string;
  labelFallback: string;
}

export const ABOUT_PAGES: AboutPage[] = [
  { slug: "", labelKey: "about.pages.why", labelFallback: "Why {{site}}" },
  { slug: "how-it-works", labelKey: "about.pages.how", labelFallback: "How it works" },
  { slug: "reading", labelKey: "about.pages.reading", labelFallback: "Reading a topic page" },
  { slug: "scores", labelKey: "about.pages.scores", labelFallback: "Understanding a score" },
  { slug: "data", labelKey: "about.pages.data", labelFallback: "Where the data come from" },
  { slug: "project", labelKey: "about.pages.project", labelFallback: "The project and what comes next" },
];

export function aboutPath(page: AboutPage): string {
  return page.slug ? `/about/${page.slug}` : "/about";
}
