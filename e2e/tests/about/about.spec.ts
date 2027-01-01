import { test, expect, type Page } from '@playwright/test';

// US-ABOUT-01 — The "About" section reads in order, for anonymous visitors, on desktop and phone.
const PAGES = [
  { path: '/about', tab: 'Why' },
  { path: '/about/how-it-works', tab: 'How it works' },
  { path: '/about/physician', tab: 'Physician space' },
  { path: '/about/reading', tab: 'Reading a page' },
  { path: '/about/scores', tab: 'Scores' },
  { path: '/about/data', tab: 'Data' },
  { path: '/about/project', tab: 'The project' },
  { path: '/about/patients', tab: 'For patients' },
];

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test.describe('About section', () => {
  test('walks through every page with the Next link', async ({ page }) => {
    await page.goto('/about', { waitUntil: 'domcontentloaded' });
    for (const [i, current] of PAGES.entries()) {
      await expect(page).toHaveURL(new RegExp(`${current.path}$`));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('tab', { name: current.tab, exact: true })).toHaveAttribute('aria-selected', 'true');
      const next = page.getByRole('link', { name: /^next/i });
      if (i === PAGES.length - 1) {
        await expect(next).toHaveCount(0);
      } else {
        await next.click();
      }
    }
  });

  test('the score simulator reacts to the studies', async ({ page }) => {
    await page.goto('/about/scores', { waitUntil: 'domcontentloaded' });
    const reading = page.getByTestId('about-score-reading');
    const before = await reading.textContent();
    await page.getByRole('button', { name: 'For', exact: true }).nth(2).click();
    await expect(reading).not.toHaveText(before ?? '');
  });

  test('the home page leads to the About section and the patients page', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: /patients and families/i }).click();
    await expect(page).toHaveURL(/\/about\/patients$/);
    await expect(page.getByRole('heading', { level: 1, name: /chronic pain/i })).toBeVisible();
  });

  test('the advanced chapter has its own tabs and reading order', async ({ page }) => {
    await page.goto('/about/project', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Going further' }).click();
    await expect(page).toHaveURL(/\/about\/methods$/);
    await expect(page.getByRole('tab')).toHaveCount(2);
    await expect(page.getByRole('img', { name: /HyperGraphRAG 35.35/ })).toBeVisible();
    await page.getByRole('link', { name: /^next/i }).click();
    await expect(page).toHaveURL(/\/about\/hypergraph$/);
    await expect(page.getByTestId('about-hyper-example')).toBeVisible();
    await expect(page.getByRole('link', { name: /^next/i })).toHaveCount(0);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('no page scrolls sideways', async ({ page }) => {
      for (const path of [...PAGES.map((p) => p.path), '/about/methods', '/about/hypergraph']) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expectNoHorizontalScroll(page);
      }
    });
  });
});
