import { test, expect } from '../../fixtures/test-fixtures';
import { loginAsAdminViaAPI, clearAuthState, getAccessToken, entityIdFromPage } from '../../fixtures/auth-helpers';

test.describe('Relation Edit and Delete', () => {
  let sourceId: string;
  let entity1Id: string;
  let entity2Id: string;
  let relationId: string;

  test.beforeEach(async ({ page, cleanup, testLabel, testSlug }) => {
    await loginAsAdminViaAPI(page);

    const sourceTitle = testLabel('source');
    await page.goto('/sources/new');
    await page.waitForLoadState('domcontentloaded');
    await page.getByRole('textbox', { name: 'Title' }).fill(sourceTitle);
    await page.getByRole('textbox', { name: 'URL' }).fill(`https://example.com/${testSlug('url')}`);
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/sources\/([a-f0-9-]+)/);
    sourceId = page.url().match(/\/sources\/([a-f0-9-]+)/)?.[1] ?? '';
    cleanup.track('source', sourceId);

    const slug1 = testSlug('e1');
    await page.goto('/entities/new');
    await page.waitForLoadState('domcontentloaded');
    await page.getByRole('textbox', { name: 'Slug' }).fill(slug1);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Entity 1 for relation edit');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/([a-f0-9-]+)/);
    entity1Id = await entityIdFromPage(page);
    cleanup.track('entity', entity1Id);

    const slug2 = testSlug('e2');
    await page.goto('/entities/new');
    await page.waitForLoadState('domcontentloaded');
    await page.getByRole('textbox', { name: 'Slug' }).fill(slug2);
    await page.getByRole('textbox', { name: 'Summary', exact: true }).fill('Entity 2 for relation edit');
    await page.getByRole('button', { name: /create|submit/i }).click();
    await page.waitForURL(/\/entities\/([a-f0-9-]+)/);
    entity2Id = await entityIdFromPage(page);
    cleanup.track('entity', entity2Id);

    const API_URL = process.env.API_URL || 'http://localhost:8001';
    const token = await getAccessToken(page);
    const resp = await page.request.post(`${API_URL}/api/relations/`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      data: {
        source_id: sourceId,
        kind: 'mentions',
        direction: 'forward',
        confidence: 0.8,
        roles: [
          { entity_id: entity1Id, role_type: 'subject', weight: 1.0, coverage: 1.0 },
          { entity_id: entity2Id, role_type: 'object', weight: 1.0, coverage: 1.0 },
        ],
      },
    });
    if (!resp.ok()) {
      throw new Error(`beforeEach relation creation failed: ${resp.status()} ${await resp.text()}`);
    }
    const data = await resp.json();
    relationId = data.id;
    cleanup.track('relation', relationId);
  });

  test.afterEach(async ({ page }) => {
    await clearAuthState(page);
  });

  // US-REL-03 — Edit Relation
  test('should navigate to the relation edit page', async ({ page }) => {
    expect(relationId, 'No relation was created in beforeAll — seed relation data to run this test').toBeTruthy();

    await page.goto(`/relations/${relationId}/edit`);
    await expect(page).toHaveURL(`/relations/${relationId}/edit`);
    await expect(
      page.getByRole('heading', { name: /edit relation/i })
        .or(page.locator('text=/edit relation/i').first())
    ).toBeVisible({ timeout: 10000 });
  });

  test('should pre-fill form with current relation values', async ({ page }) => {
    expect(relationId, 'No relation was created in beforeAll — seed relation data to run this test').toBeTruthy();

    await page.goto(`/relations/${relationId}/edit`);
    await page.waitForLoadState('domcontentloaded');

    const kindField = page.getByLabel(/relation kind|kind/i);
    await expect(kindField).toBeVisible({ timeout: 5000 });
    await expect(kindField).toHaveValue('mentions');
  });

  test('should save a relation update and create a new revision', async ({ page }) => {
    const API_URL = process.env.API_URL || 'http://localhost:8001';
    const token = await getAccessToken(page);

    const beforeResp = await page.request.get(`${API_URL}/api/relations/${relationId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(beforeResp.ok()).toBe(true);
    const beforeData = await beforeResp.json();

    await page.goto(`/relations/${relationId}/edit`);
    await page.waitForLoadState('domcontentloaded');

    const kindField = page.getByLabel(/relation kind|kind/i);
    await expect(kindField).toBeVisible({ timeout: 5000 });
    await kindField.clear();
    await kindField.fill('updated-mention');

    await page.getByRole('button', { name: /save|update/i }).click();
    await page.waitForURL(/\/(relations|sources)\/[a-f0-9-]+/, { timeout: 10000 });
    await page.waitForLoadState('networkidle', { timeout: 5000 });

    const afterResp = await page.request.get(`${API_URL}/api/relations/${relationId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(afterResp.ok()).toBe(true);
    const afterData = await afterResp.json();

    expect(afterData.kind).toBe('updated-mention');
    expect(afterData.updated_at).not.toBe(beforeData.updated_at);
  });

  // US-REL-04 — Delete Relation
  test('should delete a relation from the source detail page', async ({ page }) => {
    expect(relationId, 'No relation was created in beforeAll — seed relation data to run this test').toBeTruthy();

    await page.goto(`/sources/${sourceId}`);
    await page.waitForLoadState('domcontentloaded');

    // The page has several Delete buttons: use the one next to this relation's edit link.
    const editLink = page.locator(`a[href="/relations/${relationId}/edit"]`);
    const deleteButton = page.getByRole('listitem').filter({ has: editLink })
      .getByRole('button', { name: 'Delete', exact: true });
    await expect(deleteButton).toBeVisible({ timeout: 10000 });
    await deleteButton.click();

    const confirmButton = page.locator('.MuiDialog-root [role="dialog"]').getByRole('button', { name: /delete|confirm/i });
    await expect(confirmButton).toBeVisible({ timeout: 3000 });
    await confirmButton.click();
    await page.waitForLoadState('networkidle', { timeout: 5000 });

    await expect(editLink).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/sources/${sourceId}`));
  });
});
