import { expect, test } from '../../src/core/testing/fixtures.js';
import { getRoleCredentials, missingCredentialVarNames } from '../../config/users.js';

/**
 * US3 negative-permission pattern (probe-based until the auth/navigation
 * spike pins exact controls): as the read-only role, a create-type action
 * must be absent/disabled, or attempting it must produce an error and no
 * state change. Tighten locators per project from spike evidence.
 */
test.describe('negative permission checks', () => {
  test('read-only role cannot reach a create control enabled on the landing surface', async ({
    page,
    project,
    loginAs,
    openProject,
  }) => {
    test.skip(
      !getRoleCredentials('readonly'),
      `missing credentials for role "readonly": set ${missingCredentialVarNames('readonly').join(' and ')}`,
    );

    await openProject();
    await loginAs('readonly');

    const createControls = page.getByRole('button', {
      name: /create|add new|new asset|new material/i,
    });
    const count = await createControls.count();
    if (count === 0) {
      // Denial-by-absence on the landing surface is an acceptable negative result.
      expect(count, `read-only session rendered a create control in ${project.name}`).toBe(0);
      return;
    }
    const first = createControls.first();
    const enabled = await first.isEnabled().catch(() => false);
    expect(enabled, 'read-only user sees an enabled create control').toBe(false);
  });
});
