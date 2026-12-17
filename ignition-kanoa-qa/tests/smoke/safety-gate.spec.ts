import { expect, test } from '../../src/core/testing/fixtures.js';
import { ENVIRONMENTS } from '../../config/environments.js';
import {
  BlockedUnsafeEnvironmentError,
  assertWriteAllowed,
  resolveEnvironment,
} from '../../src/core/testing/safety.js';

/**
 * US2 safety-gate verification (SC-002). This spec performs NO writes in any
 * branch — it only exercises the authorization predicate against fabricated
 * environment snapshots.
 */
test.describe('safety gate @write', () => {
  test('blocks writes when QA_ALLOW_WRITES is not "true"', async ({ environment }) => {
    expect(() =>
      assertWriteAllowed(environment, { ...process.env, QA_ALLOW_WRITES: 'false' }),
    ).toThrow(BlockedUnsafeEnvironmentError);
  });

  test('blocks writes for a registry entry that is not authorizedForWrites', async () => {
    const readonlyEnv = resolveEnvironmentFor('shared-readonly');
    expect(() =>
      assertWriteAllowed(readonlyEnv, { ...process.env, QA_ALLOW_WRITES: 'true' }),
    ).toThrow(/not authorizedForWrites/);
  });

  test('allows writes only when every condition holds (predicate only, no write)', async ({
    environment,
  }) => {
    if (!environment.authorizedForWrites) {
      test.skip(
        true,
        'current environment is not authorizedForWrites; covered by negative cases above',
      );
    }
    expect(() =>
      assertWriteAllowed(environment, { ...process.env, QA_ALLOW_WRITES: 'true' }),
    ).not.toThrow();
  });

  test('hostname alone never authorizes: unregistered env fails resolution', async () => {
    expect(() =>
      resolveEnvironment({
        QA_ENVIRONMENT: 'local-dev-test',
        QA_GATEWAY_URL: 'http://test.invalid',
      }),
    ).toThrow(/Unknown QA_ENVIRONMENT|does not exactly match/);
  });
});

function resolveEnvironmentFor(id: string) {
  const entry = ENVIRONMENTS[id];
  if (!entry) throw new Error(`test fixture env missing: ${id}`);
  return entry;
}
