import { expect, test } from '../../src/core/testing/fixtures.js';
import { perspectiveClientPath } from '../../config/projects.js';

/**
 * API-level checks via APIRequestContext (FR-017). Only verified HTTP
 * behaviors are asserted (T017 layers 1-2); no Kanoa endpoint is invented.
 */
test.describe('Gateway HTTP API surface', () => {
  test('gateway base URL responds', async ({ apiRequest }) => {
    const response = await apiRequest.get('/');
    expect(response.status()).toBeLessThan(500);
  });

  test('perspective client shell is served for the configured project', async ({
    apiRequest,
    project,
  }) => {
    const response = await apiRequest.get(perspectiveClientPath(project.name));
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body.toLowerCase()).toContain('perspective');
  });
});
