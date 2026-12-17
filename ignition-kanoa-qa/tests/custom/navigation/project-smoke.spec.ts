import { expect, test } from '../../../src/core/testing/fixtures.js';
import { getRoleCredentials, missingCredentialVarNames } from '../../../config/users.js';

/**
 * US3 custom-project authenticated smoke (inaugural target: kanoaCustom).
 * Skips cleanly when role secrets are unprovisioned (see kanoa-smoke.spec.ts).
 */
test.describe('Custom Perspective project authenticated smoke', () => {
  test('opens the custom project authenticated as its configured role', async ({
    project,
    loginAs,
    openProject,
    perspectivePage,
  }) => {
    const role = project.defaultRole;
    test.skip(
      !getRoleCredentials(role),
      `missing credentials for role "${role}": set ${missingCredentialVarNames(role).join(' and ')}`,
    );

    await openProject();
    await loginAs(role);
    await perspectivePage.expectSessionReady(project);
    await perspectivePage.expectNoSessionError();
    expect((await perspectivePage.title()).length).toBeGreaterThan(0);
  });
});
