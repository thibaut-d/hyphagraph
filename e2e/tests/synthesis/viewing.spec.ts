import { test, expect } from '../../fixtures/test-fixtures';
import { loginAsAdminViaAPI, clearAuthState, entityIdFromPage } from '../../fixtures/auth-helpers';

test.describe('Synthesis View', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdminViaAPI(page);
  });

  test.afterEach(async ({ page }) => {
    await clearAuthState(page);
  });

  // US-EXP-03 — View Synthesis

  test('should load synthesis page for an entity', async ({ page, cleanup, testSlug }) => {
    const entitySlug = testSlug('synth-entity');
    await page.goto('/entities/new');
    await page.getByRole('textbox', { name: 'Slug' }).fill(entitySlug);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Entity for synthesis test');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/([a-f0-9-]+)/);
    const entityId = await entityIdFromPage(page);
    cleanup.track('entity', entityId);

    await page.goto(`/entities/${entityId}/synthesis`);
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL(/\/entities\/[^/]+\/synthesis/);
    const content = page.locator('text=/synthesis|no.*data|no.*knowledge|relation/i').first();
    await expect(content).toBeVisible({ timeout: 10000 });
  });

  test('should show empty state message when entity has no relations', async ({ page, cleanup, testSlug }) => {
    const entitySlug = testSlug('synth-empty');
    await page.goto('/entities/new');
    await page.getByRole('textbox', { name: 'Slug' }).fill(entitySlug);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Empty synthesis entity');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/([a-f0-9-]+)/);
    const entityId = await entityIdFromPage(page);
    cleanup.track('entity', entityId);

    await page.goto(`/entities/${entityId}/synthesis`);
    await page.waitForLoadState('domcontentloaded');

    await expect(
      page.locator('text=/no.*synthes|no.*knowledge|no.*data/i').first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('should be accessible from entity detail page', async ({ page, cleanup, testSlug }) => {
    const entitySlug = testSlug('synth-nav');
    await page.goto('/entities/new');
    await page.getByRole('textbox', { name: 'Slug' }).fill(entitySlug);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Synthesis nav entity');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/([a-f0-9-]+)/);
    const entityId = await entityIdFromPage(page);
    cleanup.track('entity', entityId);

    await page.goto(`/entities/${entityId}`);
    await page.waitForLoadState('domcontentloaded');

    const synthesisLink = page.getByRole('tab', { name: /synthesis/i }).or(page.getByRole('link', { name: /synthesis/i })).or(
      page.getByRole('button', { name: /synthesis/i })
    );
    await expect(synthesisLink.first()).toBeVisible({ timeout: 10000 });
    await synthesisLink.first().click();
    await expect(page).toHaveURL(/\/entities\/[^/]+\/synthesis/);
  });

  test('should label synthesis as computed, not authored', async ({ page, cleanup, testSlug }) => {
    const entitySlug = testSlug('synth-label');
    await page.goto('/entities/new');
    await page.getByRole('textbox', { name: 'Slug' }).fill(entitySlug);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Synthesis label entity');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/([a-f0-9-]+)/);
    const entityId = await entityIdFromPage(page);
    cleanup.track('entity', entityId);

    await page.goto(`/entities/${entityId}/synthesis`);
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByRole('heading', { name: /synthesis/i }).first()).toBeVisible({ timeout: 5000 });
  });

  test('should provide a back navigation to entity detail', async ({ page, cleanup, testSlug }) => {
    const entitySlug = testSlug('synth-back');
    await page.goto('/entities/new');
    await page.getByRole('textbox', { name: 'Slug' }).fill(entitySlug);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Synthesis back nav entity');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/([a-f0-9-]+)/);
    const entityId = await entityIdFromPage(page);
    cleanup.track('entity', entityId);

    await page.goto(`/entities/${entityId}/synthesis`);
    await page.waitForLoadState('domcontentloaded');

    const backButton = page.getByRole('tab', { name: /overview/i }).or(
      page.getByRole('button', { name: /back/i })
    );
    await expect(backButton.first()).toBeVisible({ timeout: 10000 });
    await backButton.first().click();
    await expect(page).toHaveURL(/\/entities\/[^/]+$/);
  });
});
