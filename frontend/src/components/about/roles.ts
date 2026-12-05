/**
 * The five elements that make a study result comparable, with the colour each
 * keeps in every drawing of the "About" section.
 */
export const RESULT_ROLES = [
  { id: "population", fallback: "Population", color: "#7551FF" },
  { id: "intervention", fallback: "Intervention", color: "#01B574" },
  { id: "comparator", fallback: "Comparator", color: "#E0682B" },
  { id: "measure", fallback: "Measure", color: "#D6127E" },
  { id: "timing", fallback: "Timing", color: "#2B7DE0" },
] as const;

export type ResultRoleId = (typeof RESULT_ROLES)[number]["id"];

/** Deterministic pseudo-random generator (Park–Miller), so drawings never move between renders. */
export function seededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}
