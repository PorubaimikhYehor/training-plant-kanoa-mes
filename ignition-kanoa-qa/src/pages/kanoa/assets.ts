import { expect, type Page } from '@playwright/test';
import type { AssetRecord } from '../../core/testing/test-data.js';

/**
 * Kanoa Assets page object (probe-based until the T035 spike against an
 * authenticated session pins exact navigation/locators — then tighten here
 * and cite the evidence). Intent methods only; tests assert outcomes.
 */
export class KanoaAssetsPage {
  constructor(readonly page: Page) {}

  async openAssets(): Promise<void> {
    // Kanoa navigation is role/project-specific; prefer a visible "Assets"
    // navigation entry, otherwise the landing surface itself must already be
    // the assets area (session-ready was asserted by the caller).
    const nav = this.page.getByRole('button', { name: /^assets$/i }).first();
    if ((await nav.count()) > 0) await nav.click();
    await expect(this.page.locator('body')).toContainText(/asset/i, { timeout: 30_000 });
  }

  async expectAssetVisible(record: AssetRecord): Promise<void> {
    await expect(this.page.locator('body')).toContainText(record.name, { timeout: 30_000 });
  }

  /** Fill a create-asset form by label where present; fails with a field inventory if the form differs. */
  async createAsset(record: AssetRecord): Promise<void> {
    const createButton = this.page.getByRole('button', { name: /create|add|new asset/i }).first();
    if ((await createButton.count()) > 0) await createButton.click();

    const nameField = this.page.getByLabel(/name/i).first();
    if ((await nameField.count()) === 0) {
      const types = await this.page
        .locator('input, textarea')
        .evaluateAll((els) => els.map((el) => el.tagName.toLowerCase()));
      throw new Error(
        `Asset create form: no Name-labeled field found (spike refinement needed). Fields present: ${types.join(', ') || 'none'}`,
      );
    }
    await nameField.fill(record.name);
    const descriptionField = this.page.getByLabel(/description/i).first();
    if ((await descriptionField.count()) > 0) await descriptionField.fill(record.description);

    const save = this.page.getByRole('button', { name: /save|create|submit|ok/i }).first();
    if ((await save.count()) > 0) await save.click();
  }
}
