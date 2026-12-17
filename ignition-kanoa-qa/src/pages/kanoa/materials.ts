import { expect, type Page } from '@playwright/test';
import type { MaterialRecord } from '../../core/testing/test-data.js';

/**
 * Kanoa Materials page object (probe-based until the T035 spike pins exact
 * navigation/locators). Intent methods only.
 */
export class KanoaMaterialsPage {
  constructor(readonly page: Page) {}

  async openMaterials(): Promise<void> {
    const nav = this.page.getByRole('button', { name: /^materials$/i }).first();
    if ((await nav.count()) > 0) await nav.click();
    await expect(this.page.locator('body')).toContainText(/material/i, { timeout: 30_000 });
  }

  async expectMaterialVisible(record: MaterialRecord): Promise<void> {
    await expect(this.page.locator('body')).toContainText(record.name, { timeout: 30_000 });
  }

  async createMaterial(record: MaterialRecord): Promise<void> {
    const createButton = this.page
      .getByRole('button', { name: /create|add|new material/i })
      .first();
    if ((await createButton.count()) > 0) await createButton.click();

    const nameField = this.page.getByLabel(/name/i).first();
    if ((await nameField.count()) === 0) {
      const types = await this.page
        .locator('input, textarea')
        .evaluateAll((els) => els.map((el) => el.tagName.toLowerCase()));
      throw new Error(
        `Material create form: no Name-labeled field found (spike refinement needed). Fields present: ${types.join(', ') || 'none'}`,
      );
    }
    await nameField.fill(record.name);
    const descriptionField = this.page.getByLabel(/description/i).first();
    if ((await descriptionField.count()) > 0) await descriptionField.fill(record.description);

    const save = this.page.getByRole('button', { name: /save|create|submit|ok/i }).first();
    if ((await save.count()) > 0) await save.click();
  }
}
