import { describe, it, expect } from "vitest";
import type { RelationRead } from "../../../types/relation";
import { readingTrail, selectedRelation, selectionPath, publicationUrl, assertionText } from "../readingTrail";

describe("evidence trail", () => {
  const reading = {
    query: "topic=a&context=b&opposed=1&claim=c&relation=r&layer=sources",
    sourceId: "s", members: [], focusId: "r",
  };
  const row = { id: "r", source_id: "s", notes: "A note", evidence_context: { assertion_text: { invalid: true } } } as unknown as RelationRead;
  it("preserves selection, context, filter and layer on the internal search route", () => {
    expect(readingTrail({ reading }, "s")).toEqual(reading);
    expect(selectionPath(reading)).toEqual({ pathname: "/", search: "?" + reading.query });
    expect(readingTrail({ reading }, "other")).toBeUndefined();
    expect(readingTrail({ reading: { ...reading, query: "//outside.example" } }, "s")).toBeUndefined();
  });
  it("requires exactly one matching source and relation", () => {
    expect(selectedRelation([row], "s", "r")).toBe(row);
    expect(selectedRelation([row], "s", "other")).toBeUndefined();
    expect(selectedRelation([row], "other", "r")).toBeUndefined();
    expect(selectedRelation([row,row], "s", "r")).toBeUndefined();
    expect(assertionText(row)).toBeUndefined();
  });
  it("only links to usable web addresses", () => {
    expect(publicationUrl(" javascript:alert(0)")).toBeUndefined();
    expect(publicationUrl("https://")).toBeUndefined();
    expect(publicationUrl("https://pubmed.ncbi.nlm.nih.gov/42/")).toBe("https://pubmed.ncbi.nlm.nih.gov/42/");
  });
});
