import { test, expect } from '../../fixtures/test-fixtures';
import { loginAsAdminViaAPI, clearAuthState, entityIdFromPage, getAccessToken } from '../../fixtures/auth-helpers';

test.describe('Global Search', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdminViaAPI(page);
  });

  test.afterEach(async ({ page }) => {
    await clearAuthState(page);
  });

  // US-SRCH-01 — Global Search

  test('should load the search page at /search', async ({ page }) => {
    await page.goto('/search');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL('/search');
    const searchInput = page.getByLabel(/search entities, publications/i).first();
    await expect(searchInput).toBeVisible({ timeout: 10000 });
  });

  test('should be reachable from the navbar search field', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const navbarSearch = page.getByRole('banner').getByRole('combobox', { name: /search/i });
    await expect(navbarSearch).toBeVisible({ timeout: 5000 });
    await navbarSearch.fill('pain');
    await navbarSearch.press('Enter');
    await expect(page).toHaveURL(/\/search/);
  });

  test('should return entity results matching a query', async ({ page, cleanup, testSlug }) => {
    const entitySlug = testSlug('searchable-entity');
    await page.goto('/entities/new');
    await page.getByRole('textbox', { name: 'Slug' }).fill(entitySlug);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Searchable entity for global search');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/[a-f0-9-]+/);
    const entityId = await entityIdFromPage(page);
    cleanup.track('entity', entityId);

    await page.goto('/search');
    await page.waitForLoadState('networkidle');

    const searchInput = page.getByLabel(/search entities, publications/i).first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill(entitySlug);

    await expect(page.locator(`text=${entitySlug}`).first()).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to entity detail when result is clicked', async ({ page, cleanup, testSlug }) => {
    const entitySlug = testSlug('search-nav-entity');
    await page.goto('/entities/new');
    await page.getByRole('textbox', { name: 'Slug' }).fill(entitySlug);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Search nav entity');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/[a-f0-9-]+/);
    const entityId = await entityIdFromPage(page);
    cleanup.track('entity', entityId);

    await page.goto('/search');
    await page.waitForLoadState('networkidle');

    const searchInput = page.getByLabel(/search entities, publications/i).first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill(entitySlug);

    const result = page.locator(`text=${entitySlug}`).first();
    await expect(result).toBeVisible({ timeout: 10000 });
    await result.click();
    await expect(page).toHaveURL(/\/entities\/[a-f0-9-]+/);
  });

  test('should return source results matching a query', async ({ page, cleanup, testLabel, testSlug }) => {
    const sourceTitle = testLabel('searchable-source');
    await page.goto('/sources/new');
    await page.waitForLoadState('domcontentloaded');
    await page.getByRole('textbox', { name: 'Title' }).fill(sourceTitle);
    await page.getByRole('textbox', { name: 'URL' }).fill(`https://example.com/${testSlug('url')}`);
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/sources\/[a-f0-9-]+/);
    const sourceId = page.url().match(/\/sources\/([a-f0-9-]+)/)?.[1] ?? '';
    cleanup.track('source', sourceId);

    await page.goto('/search');
    await page.waitForLoadState('networkidle');

    // Target the main page search input (not the navbar autocomplete)
    const searchInput = page.locator('main').getByRole('textbox', { name: /^search/i });
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    // Use the plain label suffix (no special chars) as the search query
    const searchQuery = 'searchable-source';
    await searchInput.fill(searchQuery);

    await searchInput.press('Enter');
    await expect(page.locator('main').getByText(sourceTitle).first()).toBeVisible({ timeout: 10000 });
  });

  test('should show autocomplete results from the nav search bar', async ({ page, cleanup, testSlug }) => {
    const API_URL = process.env.API_URL || 'http://localhost:8001';
    const token = await getAccessToken(page);
    const slug = testSlug('autocomplete');
    const resp = await page.request.post(`${API_URL}/api/entities/`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      data: { slug, summary: { en: 'Autocomplete target' } },
    });
    expect(resp.ok()).toBeTruthy();
    cleanup.track('entity', (await resp.json()).id);

    await page.goto('/entities');
    await expect(page.getByRole('heading', { name: 'Entities' })).toBeVisible();

    const searchInput = page.getByRole('combobox', { name: /search papers, concepts and relations/i });
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill(slug);

    const listbox = page.getByRole('listbox');
    await expect(listbox).toBeVisible({ timeout: 5000 });
    await expect(listbox.getByRole('option', { name: new RegExp(slug) }).first()).toBeVisible();
  });
});
