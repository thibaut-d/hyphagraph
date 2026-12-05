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
];

export function aboutPath(page: AboutPage): string {
  return page.slug ? `/about/${page.slug}` : "/about";
}
