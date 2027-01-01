import { apiFetch } from "./client";
import { buildQueryString, createSearchParams } from "./queryString";

/** What a question names: see backend/app/services/agent/concepts.py. */
export interface Concept {
  slug: string;
  name: string;
}

export interface Concepts {
  concepts: Concept[];
  ambiguous: { matched: string; candidates: Concept[] }[];
  ignored: string[];
  nearby: Concept[];
}

export function readConcepts(question: string, lang: string): Promise<Concepts> {
  const params = createSearchParams((search) => {
    search.set("q", question);
    search.set("lang", lang);
  });
  return apiFetch<Concepts>(`/agent/concepts${buildQueryString(params)}`);
}
