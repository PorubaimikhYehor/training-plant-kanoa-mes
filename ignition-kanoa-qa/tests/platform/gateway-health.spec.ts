import { expect, test } from '../../src/core/testing/fixtures.js';

test.describe('Ignition Gateway platform', () => {
  test('gateway base URL is reachable', async ({ gatewayClient }) => {
    const result = await gatewayClient.checkGateway();
    expect(result.ok, `${result.reason}: ${result.detail ?? ''}`).toBe(true);
    expect(result.durationMs).toBeLessThan(30_000);
  });

  test('perspective client shell loads for the configured project', async ({
    gatewayClient,
    project,
  }) => {
    const result = await gatewayClient.checkPerspectiveProject(project.name);
    expect(result.ok, `${result.reason}: ${result.detail ?? ''}`).toBe(true);
  });

  test('unknown perspective project is reported as an http error, not a hang', async ({
    gatewayClient,
  }) => {
    const result = await gatewayClient.checkPerspectiveProject('qa-project-that-does-not-exist');
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('http-error');
  });
});
