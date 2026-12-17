import { expect, test } from '../../../src/core/testing/fixtures.js';
import { materialFactory } from '../../../src/core/testing/test-data.js';
import { getRoleCredentials, missingCredentialVarNames } from '../../../config/users.js';
import { KanoaMaterialsPage } from '../../../src/pages/kanoa/materials.js';
import { log } from '../../../src/helpers/logging.js';

/**
 * US5 inaugural Kanoa workflow: create a material through the application
 * and assert visibility. Write-guarded; mark-only cleanup (see assets spec).
 */
test.describe('Kanoa materials workflow @write', () => {
  test('operator creates a material and sees it listed', async ({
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

    const record = materialFactory(testData);
    cleanupRegistry.register(`material ${record.id}`, async () => {
      log.info('qa material cleanup (mark-only)', { runId: testData.runId, materialId: record.id });
    });

    await openProject();
    await loginAs(role);
    const materials = new KanoaMaterialsPage(page);
    await materials.openMaterials();
    await materials.createMaterial(record);
    await materials.expectMaterialVisible(record);
    expect(record.id).toMatch(/^QA-/);
  });
});
