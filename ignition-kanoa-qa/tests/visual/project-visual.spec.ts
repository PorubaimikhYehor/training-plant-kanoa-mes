import { expect, test } from '../../src/core/testing/fixtures.js';

/**
 * US8 opt-in visual regression (FR-028). Baselines live in *-snapshots/ next
 * to this spec and must be owner-approved (see README.md in this folder).
 * Only run via `npm run test:visual` — never part of smoke/regression gates.
 * Until baselines exist, the first run generates them (`--update-snapshots`)
 * and comparisons pass trivially; review generated images before committing.
 */
test.describe('visual regression @visual', () => {
  test('project opening surface matches baseline', async ({ page, openProject, project }) => {
    test.skip(project.name === 'kanoaTablet', 'tablet baselines added after spike stability check');
    await openProject();
    await expect(page).toHaveScreenshot(`${project.name}-open.png`, {
      fullPage: true,
      maxDiffPixelRatio: 0.02,
    });
  });
});
