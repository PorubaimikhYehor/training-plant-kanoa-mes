import type { Page } from '@playwright/test';
import { PerspectiveShellPage } from '../common/perspective-shell.js';

/**
 * US4 drill page object for the existing runnable project `kanoaTablet`.
 * Deliberately thin: it reuses the common shell (proving a new project needs
 * config + pages + tests only, no core changes). Deepen locators from spike
 * evidence when tablet-specific journeys are added.
 */
export class KanoaTabletPage extends PerspectiveShellPage {
  constructor(page: Page, baseUrl: string) {
    super(page, baseUrl);
  }
}
