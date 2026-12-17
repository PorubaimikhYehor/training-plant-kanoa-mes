import {
  test as base,
  expect,
  request as pwRequest,
  type APIRequestContext,
} from '@playwright/test';
import { PROJECTS, getProject, type PerspectiveProjectConfig } from '../../../config/projects.js';
import type { TestEnvironment } from '../../../config/environments.js';
import { GatewayClient } from '../ignition/gateway-client.js';
import { createSessionManager, type SessionManager } from '../ignition/session-manager.js';
import { SqlClient, sqlConfigFromEnv } from '../database/sql-client.js';
import { LoginPage } from '../../pages/common/login.js';
import { PerspectiveShellPage } from '../../pages/common/perspective-shell.js';
import { CleanupRegistry } from './cleanup.js';
import { assertWriteAllowed, resolveEnvironment } from './safety.js';
import { createRunId, createTestDataContext, type TestDataContext } from './test-data.js';
import type { Role } from '../../../config/users.js';

interface QaWorkerFixtures {
  runId: string;
}

interface QaFixtures {
  environment: TestEnvironment;
  project: PerspectiveProjectConfig;
  gatewayClient: GatewayClient;
  perspectivePage: PerspectiveShellPage;
  loginPage: LoginPage;
  sessionManager: SessionManager;
  /** Log in as a role on the current page/project (fresh context per test). */
  loginAs: (role: Role) => Promise<void>;
  /** Open the test's project and wait for session-ready. */
  openProject: () => Promise<void>;
  /** Throws BlockedUnsafeEnvironmentError unless write authorization holds. Call before any write. */
  writeGuard: () => void;
  testData: TestDataContext;
  cleanupRegistry: CleanupRegistry;
  /** Read-only SQL client, or null when DB verification is disabled/unconfigured. */
  sqlClient: SqlClient | null;
  /** APIRequestContext scoped to the configured Gateway base URL. */
  apiRequest: APIRequestContext;
}

function resolveProjectForTest(projectName: string | undefined): PerspectiveProjectConfig {
  const match = PROJECTS.find((p) => p.name === projectName);
  return match ?? PROJECTS[0] ?? getProject('kanoaMES');
}

export const test = base.extend<QaFixtures, QaWorkerFixtures>({
  runId: [
    async ({}, use) => {
      await use(process.env.QA_RUN_ID ?? createRunId());
    },
    { scope: 'worker' },
  ],

  environment: async ({}, use) => {
    await use(resolveEnvironment());
  },

  project: async ({}, use, testInfo) => {
    await use(resolveProjectForTest(testInfo.project.name));
  },

  gatewayClient: async ({ environment }, use) => {
    await use(new GatewayClient({ baseUrl: environment.gatewayUrl }));
  },

  perspectivePage: async ({ page, environment }, use) => {
    await use(new PerspectiveShellPage(page, environment.gatewayUrl));
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  sessionManager: async ({}, use) => {
    await use(createSessionManager());
  },

  loginAs: async ({ loginPage, project }, use) => {
    await use(async (role: Role) => {
      await loginPage.loginAs(project, role);
    });
  },

  openProject: async ({ perspectivePage, project }, use) => {
    await use(async () => {
      await perspectivePage.openProject(project);
      await perspectivePage.expectSessionReady(project);
    });
  },

  writeGuard: async ({ environment }, use) => {
    await use(() => {
      assertWriteAllowed(environment);
    });
  },

  testData: async ({ runId }, use, testInfo) => {
    await use(createTestDataContext(runId, testInfo.workerIndex));
  },

  cleanupRegistry: async ({}, use, testInfo) => {
    const registry = new CleanupRegistry();
    await use(registry);
    const failures = await registry.runAll({ runId: testInfo.titlePath.join(' ') });
    for (const failure of failures) {
      testInfo.annotations.push({
        type: 'cleanup-failed',
        description: `${failure.label}: ${failure.message}`,
      });
    }
  },

  sqlClient: async ({ environment }, use) => {
    const config = sqlConfigFromEnv(process.env, environment.database);
    const client = config ? new SqlClient(config) : null;
    try {
      await use(client);
    } finally {
      await client?.close();
    }
  },

  apiRequest: async ({ environment }, use) => {
    const context = await pwRequest.newContext({ baseURL: environment.gatewayUrl });
    try {
      await use(context);
    } finally {
      await context.dispose();
    }
  },
});

export { expect };
export { assertWriteAllowed, BlockedUnsafeEnvironmentError, QaConfigError } from './safety.js';
