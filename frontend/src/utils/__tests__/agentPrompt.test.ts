import { describe, expect, it } from "vitest";

import { agentPrompt, dossierUrl } from "../agentPrompt";

const question = "La « duloxétine » aide-t-elle\ncontre la fibromyalgie & la douleur ?";

describe("agentPrompt", () => {
  it("gives the absolute, encoded address of the file", () => {
    const url = new URL(dossierUrl(question, "fr"));
    expect(url.origin).toBe(window.location.origin);
    expect(url.pathname).toBe("/api/agent/dossier");
    expect(url.searchParams.get("q")).toBe(question);
    expect(url.searchParams.get("lang")).toBe("fr");
    expect(dossierUrl(question, "fr")).not.toMatch(/\s/);
  });

  it("keeps quotes and line breaks of the question", () => {
    const prompt = agentPrompt(question, "fr");
    expect(prompt).toContain(question);
    expect(prompt).toContain(dossierUrl(question, "fr"));
    expect(prompt).toContain(`${window.location.origin}/api/agent?lang=fr`);
  });

  it.each(["fr", "en"] as const)("asks for curl first and the browser last (%s)", (lang) => {
    const prompt = agentPrompt("pain", lang);
    const order = ["1. curl", "2. ", "3. "].map((step) => prompt.indexOf(step));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(Math.min(...order)).toBeGreaterThan(0);
    expect(prompt.slice(order[2])).toMatch(/^3\. (un navigateur|a browser)/);
  });

  it("has the visitor send the report", () => {
    expect(agentPrompt("pain", "fr")).toContain("Je relirai et j'enverrai moi-même.");
    expect(agentPrompt("pain", "en")).toContain("I will check it and send it myself.");
  });

  it("is translated", () => {
    expect(agentPrompt("pain", "en")).toContain("Give no personal medical advice.");
  });
});
