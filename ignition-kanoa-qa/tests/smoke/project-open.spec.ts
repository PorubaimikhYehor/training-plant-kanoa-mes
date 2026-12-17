import { expect, test } from '../../src/core/testing/fixtures.js';

test.describe('Perspective project smoke (unauthenticated boot)', () => {
  test('configured perspective project opens and initializes a session surface', async ({
    openProject,
    perspectivePage,
    project,
  }) => {
    await openProject();
    await perspectivePage.expectNoSessionError();
    const title = await perspectivePage.title();
    // Ignition's shell title is "Perspective" unless the project overrides it
    // (spike-verified on the local stack for kanoaMES/kanoaCustom).
    expect(title.length, `empty page title for ${project.name}`).toBeGreaterThan(0);
  });
});
