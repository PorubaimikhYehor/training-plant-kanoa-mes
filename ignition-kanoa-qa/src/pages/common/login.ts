import type { Page } from '@playwright/test';
import type { PerspectiveProjectConfig } from '../../../config/projects.js';
import { createSessionManager, type SessionManager } from '../../core/ignition/session-manager.js';
import type { Role } from '../../../config/users.js';

/**
 * Login page object. Delegates to SessionManager (probe-based locators until
 * the T026 spike pins exact DOM hooks — then candidates get tightened here).
 */
export class LoginPage {
  readonly sessions: SessionManager = createSessionManager();

  constructor(readonly page: Page) {}

  hasCredentials(role: Role): boolean {
    return this.sessions.hasCredentials(role);
  }

  async loginAs(project: PerspectiveProjectConfig, role: Role): Promise<void> {
    await this.sessions.login(this.page, project, role);
  }
}
