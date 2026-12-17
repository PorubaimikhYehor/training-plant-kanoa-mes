import { expect, test } from '../../src/core/testing/fixtures.js';
import { getRoleCredentials, missingCredentialVarNames } from '../../config/users.js';

/**
 * US3 Kanoa authenticated smoke. Skips (does not fail) when the configured
 * role's secrets are absent — provisioning users is an environment-owner
 * task (spec Assumptions); the skip reason names the missing env vars.
 */
test.describe('Kanoa MES authenticated smoke', () => {
  test('opens kanoaMES authenticated as the project default role', async ({
    project,
    loginAs,
    loginPage,
    openProject,
    perspectivePage,
  }) => {
    test.skip(
      project.name !== 'kanoaMES',
      'this spec targets the kanoaMES Playwright project (use --project=kanoaMES)',
    );
    const role = project.defaultRole;
    test.skip(
      !getRoleCredentials(role),
      `missing credentials for role "${role}": set ${missingCredentialVarNames(role).join(' and ')}`,
    );

    await openProject();
    await loginAs(role);
    await perspectivePage.expectSessionReady(project);
    await perspectivePage.expectNoSessionError();
    expect(loginPage.hasCredentials(role)).toBe(true);
  });
});
