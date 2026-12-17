import { expect, test } from '../../../src/core/testing/fixtures.js';
import { assetFactory } from '../../../src/core/testing/test-data.js';
import { getRoleCredentials, missingCredentialVarNames } from '../../../config/users.js';
import { KanoaAssetsPage } from '../../../src/pages/kanoa/assets.js';
import { log } from '../../../src/helpers/logging.js';

/**
 * US5 inaugural Kanoa workflow: create an asset through the application and
 * assert it is visible. Write-capable: writeGuard() runs first and blocks
 * outside an authorized test environment. Cleanup is mark-only until the
 * spike verifies a safe UI removal path (T035).
 */
test.describe('Kanoa assets workflow @write', () => {
  test('operator creates an asset and sees it listed', async ({
    page,
    project,
    writeGuard,
    loginAs,
    openProject,
    testData,
    cleanupRegistry,
  }) => {
    test.skip(project.name !== 'kanoaMES', 'run with --project=kanoaMES');
    const role = project.defaultRole;
    test.skip(
      !getRoleCredentials(role),
      `missing credentials for role "${role}": set ${missingCredentialVarNames(role).join(' and ')}`,
    );
    // After credential provisioning checks: refuse all writes unless the
    // target is a positively authorized test environment (SC-002).
    writeGuard();

    const record = assetFactory(testData);
    cleanupRegistry.register(`asset ${record.id}`, async () => {
      // mark-only: record the QA-created asset for environment-owner cleanup;
      // a delete-via-ui strategy replaces this once the spike verifies it.
      log.info('qa asset cleanup (mark-only)', { runId: testData.runId, assetId: record.id });
    });

    await openProject();
    await loginAs(role);
    const assets = new KanoaAssetsPage(page);
    await assets.openAssets();
    await assets.createAsset(record);
    await assets.expectAssetVisible(record);
    expect(record.id).toMatch(/^QA-/);
  });
});
