import { expect, type Page } from '@playwright/test';
import type { PerspectiveProjectConfig } from '../../../config/projects.js';
import {
  classifyVisibleError,
  createPerspectiveClient,
  type PerspectiveClient,
} from '../../core/ignition/perspective-client.js';

/**
 * Common Perspective shell page object (all projects).
 * Locators are spike-based where verification exists (T020); the shell
 * intentionally asserts on body-level session state rather than generated
 * component ids (FR-009).
 */
export class PerspectiveShellPage {
  readonly client: PerspectiveClient;

  constructor(
    readonly page: Page,
    private readonly baseUrl: string,
  ) {
    this.client = createPerspectiveClient(baseUrl);
  }

  async openProject(project: PerspectiveProjectConfig): Promise<void> {
    await this.client.openProject(this.page, project);
  }

  async expectSessionReady(project: PerspectiveProjectConfig): Promise<void> {
    await this.client.expectSessionReady(this.page, project);
  }

  async expectNoSessionError(): Promise<void> {
    const visible = await classifyVisibleError(this.page);
    expect(visible, `unexpected classified Perspective error: ${visible}`).toBeUndefined();
  }

  /** Current page title (Perspective shell sets "Perspective"; project may override). */
  async title(): Promise<string> {
    return this.page.title();
  }
}
