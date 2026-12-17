import { expect, test } from '../../../src/core/testing/fixtures.js';
import { KanoaTabletPage } from '../../../src/pages/custom/kanoa-tablet.js';
import { getProject } from '../../../config/projects.js';
import { getRoleCredentials, missingCredentialVarNames } from '../../../config/users.js';

/**
 * US4 extension drill: `kanoaTablet` was onboarded with config + this spec +
 * page object only (no src/core changes). Unauthenticated boot is asserted
 * when role secrets are absent; authenticated landing when present.
 */
test.describe('kanoaTablet project smoke (config-only onboarding)', () => {
  test('tablet project opens via the shared shell', async ({ page, environment }) => {
    const project = getProject('kanoaTablet');
    const tablet = new KanoaTabletPage(page, environment.gatewayUrl);
    await tablet.openProject(project);
    await tablet.expectSessionReady(project);
    await tablet.expectNoSessionError();
    expect((await tablet.title()).length).toBeGreaterThan(0);

    if (getRoleCredentials(project.defaultRole)) {
      const { LoginPage } = await import('../../../src/pages/common/login.js');
      const login = new LoginPage(page);
      await login.loginAs(project, project.defaultRole);
      await tablet.expectSessionReady(project);
    } else {
      test.info().annotations.push({
        type: 'auth-skipped',
        description: `authenticated landing skipped: set ${missingCredentialVarNames(project.defaultRole).join(' and ')}`,
      });
    }
  });
});
