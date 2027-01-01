import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("page language", () => {
  beforeEach(() => {
    vi.resetModules();
    document.documentElement.lang = "";
  });
  afterEach(() => localStorage.removeItem("hyphagraph_lang"));

  it.each(["fr", "en"])("declares %s as soon as the site loads", async (lang) => {
    localStorage.setItem("hyphagraph_lang", lang);
    await import("../index");
    expect(document.documentElement.lang).toBe(lang);
  });

  it("follows the language switch", async () => {
    localStorage.setItem("hyphagraph_lang", "en");
    const { default: i18n } = await import("../index");
    await i18n.changeLanguage("fr");
    expect(document.documentElement.lang).toBe("fr");
    await i18n.changeLanguage("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
