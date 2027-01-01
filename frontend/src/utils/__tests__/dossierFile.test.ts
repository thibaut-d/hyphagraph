import { describe, expect, it } from "vitest";

import { LEFT_OUT_REASONS } from "../../api/workshop";
import en from "../../i18n/en.json";
import fr from "../../i18n/fr.json";
import { resultOf, twoStudies } from "../../test/dossier";
import { addStudy, changeStudy, deleteStudy, possibleRepeats } from "../dossier";
import { dossierFilename, emptyDossier, parseDossier, resultCsv } from "../dossierFile";

const keys = (value: object, at = ""): string[] => Object.entries(value).flatMap(([key, inner]) =>
  (typeof inner === "object" ? keys(inner, `${at}${key}.`) : [at + key]));

describe("the dossier file", () => {
  it("reopens exactly what was exported", () => {
    const dossier = twoStudies();
    expect(parseDossier(JSON.stringify(dossier, null, 2))).toEqual({ dossier });
    expect(parseDossier(`\uFEFF${JSON.stringify(dossier)}`)).toEqual({ dossier });
  });

  it.each([
    ["", "not_json"], ["{", "not_json"], ["[]", "not_a_dossier"], ["null", "not_a_dossier"], ["12", "not_a_dossier"],
    [JSON.stringify({ ...emptyDossier(), format: "other" }), "not_a_dossier"],
    [JSON.stringify({ ...emptyDossier(), studies: undefined }), "not_a_dossier"],
    [JSON.stringify({ ...emptyDossier(), version: 2 }), "newer_version"],
  ])("names the problem of an unusable file: %s", (text, problem) => {
    expect(parseDossier(text)).toEqual({ problem });
  });

  it("names the file after the dossier", () => {
    expect(dossierFilename("Piscine / terre : été", "2027-01-01", "json")).toBe("piscine-terre-ete-2027-01-01.json");
    expect(dossierFilename("  ", "2027-01-01", "csv")).toBe("meta-analysis-2027-01-01.csv");
  });
});

describe("the table", () => {
  const csv = (label: string, language: "fr" | "en" = "fr") => resultCsv(twoStudies({ label }), resultOf(), language);

  it.each(["=1+1", "+1", "-1", "@SUM(A1)"])("never lets a spreadsheet run the study name %s", (label) => {
    expect(csv(label)).toContain(`\r\n'${label}`);
  });

  it("leaves negative numbers as numbers and writes French decimals with a comma", () => {
    expect(csv("Lund 2008")).toContain(";-0,32;-0,9;0,3;50;0,25;");
    expect(csv("Lund 2008", "en")).toContain(",-0.32,-0.9,0.3,50,0.25,");
  });

  it("starts with a BOM, quotes separators and translates codes", () => {
    const text = csv('Lund; "2008"\nbis');
    expect(text.startsWith("\uFEFFÉtude;")).toBe(true);
    expect(text).toContain('"Lund; ""2008""\nbis"');
    expect(text).toContain("Écart-type");
    expect(text).not.toContain("metaAnalysis.");
  });

  it("says why there is no result", () => {
    const text = resultCsv(twoStudies(), resultOf({
      combined: null, refusal: "too_few", left_out: [{ key: "lund-2008", reason: "missing_size" }],
    }), "fr");
    expect(text).toContain(fr.metaAnalysis.left_out.missing_size);
    expect(text).toContain(fr.metaAnalysis.refusal.too_few);
  });
});

describe("changes to a dossier", () => {
  it("names the repeated studies in the table", () => {
    const text = resultCsv(twoStudies(), resultOf({
      combined: null, refusal: "same_trial_twice", repeated: ["lund-2008", "assar-2020"],
    }), "fr");
    expect(text).toContain("Lund 2008, Assar 2020");
    expect(text).not.toContain("{{");
  });

  it("finds a repeat behind another one, and through a DOI or PubMed address", () => {
    const linked = changeStudy(twoStudies({ pmid: "1" }), "assar-2020", { doi: "10.1/a" });
    const three = addStudy(linked, { label: "C", pmid: "1", doi: "https://doi.org/10.1/A", same_trial_as: "lund-2008" });
    expect(possibleRepeats(three).get("c")?.key).toBe("assar-2020");
    const address = changeStudy(twoStudies({ pmid: "1" }), "assar-2020", { pmid: "https://pubmed.ncbi.nlm.nih.gov/1/" });
    expect(possibleRepeats(address).get("assar-2020")?.key).toBe("lund-2008");
  });

  it("gives every study its own key", () => {
    const dossier = addStudy(twoStudies(), { label: "Lund 2008" });
    expect(dossier.studies.map((study) => study.key)).toEqual(["lund-2008", "assar-2020", "lund-2008-2"]);
  });

  it("forgets a study everywhere when it leaves", () => {
    const linked = { ...changeStudy(twoStudies(), "assar-2020", { same_trial_as: "lund-2008" }), removed: ["lund-2008"] };
    const after = deleteStudy(linked, "lund-2008");
    expect(after.studies.map((study) => study.same_trial_as)).toEqual([null]);
    expect(after.removed).toEqual([]);
    expect(changeStudy(linked, "lund-2008", { decision: "pending" }).removed).toEqual([]);
  });

  it("spots a shared identifier until the studies are declared as one trial", () => {
    const both = changeStudy(twoStudies({ registry: "NCT01" }), "assar-2020", { registry: " nct01 " });
    expect(possibleRepeats(both).get("assar-2020")?.key).toBe("lund-2008");
    expect(possibleRepeats(changeStudy(both, "assar-2020", { same_trial_as: "lund-2008" })).size).toBe(0);
    expect(possibleRepeats(twoStudies()).size).toBe(0);
  });
});

it("has every wording in both languages", () => {
  expect(keys(fr.metaAnalysis).sort()).toEqual(keys(en.metaAnalysis).sort());
  for (const reason of LEFT_OUT_REASONS) expect(fr.metaAnalysis.left_out[reason]).toBeTruthy();
});
