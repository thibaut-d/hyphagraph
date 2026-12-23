// The portable demo has no server, user account, test database or global setup.
import { strict as assert } from "node:assert";
import { argv } from "node:process";
import { chromium, devices, expect } from "@playwright/test";

const file = new URL("../frontend/dist-demo/HyphaGraph.html", import.meta.url);
const browser = await chromium.launch({
  channel: argv.includes("--chrome") ? "chrome" : undefined,
});
try {
  for (const width of [390, 1366]) {
    const mobile = width === 390;
    const page = await browser.newPage({
      ...(mobile ? devices["iPhone 13"] : {}),
      viewport: { width, height: mobile ? 844 : 900 },
      colorScheme: "light",
      offline: true,
    });
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    page.on("request", (request) => {
      if (/^https?:/.test(request.url())) failures.push(request.url());
    });
    page.setDefaultTimeout(8000);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const dialog = page.getByRole("dialog");
    const home = page.getByRole("heading", {
      name: "Explorer les connaissances",
    });
    await page.goto(file.href);
    await expect(home).toBeVisible();
    await button(/Peut-on recommander l.acupuncture/).click();
    await expect(page.getByText("Aucune fiche validée")).toBeVisible();
    await button("Lire la position de la HAS").click();
    await expect(page.getByText("Position de la HAS en France")).toBeVisible();
    await button("Accueil").click();
    await button("Explorer les preuves").click();
    await button("Lire l’extrait · AC2").click();
    await expect(dialog).toHaveAccessibleName(/AC2/);
    await expect(
      dialog.getByRole("link", { name: "Document original" }),
    ).toHaveAttribute("href", /PMC6365227\/#:~:text=MD.*1\.04/);
    await button("Fermer").click();
    await page.getByRole("tab", { name: "Hypergraphe" }).click();
    await expect(button(/AC2.*Zhang/)).toBeVisible();
    await button("Sources").click();
    await expect(
      page.getByRole("heading", { name: /AC2 · Zhang/ }),
    ).toBeVisible();
    await page.goBack();
    await button("Contribuer").click();
    await expect(button("Documenter cette question")).toBeVisible();
    await button("Accueil").click();
    await button("Relire").click();
    await expect(page.getByRole("tab", { name: "Relire" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await button("Accueil").click();
    await button("English").click();
    await button("Switch to dark mode").click();
    await expect(button("Switch to light mode")).toBeVisible();
    await expect(button("Read the HAS position")).toBeVisible();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await button("Restart demo").click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(button("Read the HAS position")).toBeVisible();
    await button("Restart demo").click();
    await dialog.getByRole("button", { name: "Restart demo" }).click();
    await expect(home).toBeVisible();
    await expect(page.getByRole("textbox").first()).toHaveValue("");
    assert.deepEqual(failures, []);
    await page.close();
    console.log("Offline demo passed at " + width + " px");
  }
} finally {
  await browser.close();
}
