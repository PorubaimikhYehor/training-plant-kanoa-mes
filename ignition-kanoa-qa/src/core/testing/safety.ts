import { ENVIRONMENTS, type TestEnvironment } from '../../../config/environments.js';

/**
 * Fail-safe environment authorization (FR-022/FR-023, research.md §7).
 *
 * Read-only suites require conditions 1-2 (explicit registry id + exact URL
 * match). Write/destructive suites additionally require ALL THREE:
 *   1. QA_ENVIRONMENT names a registry entry
 *   2. QA_GATEWAY_URL exactly equals that entry's registered URL
 *   3. entry.authorizedForWrites === true AND QA_ALLOW_WRITES=true
 * Hostname substrings are never consulted.
 */
export class BlockedUnsafeEnvironmentError extends Error {
  readonly code = 'blocked-unsafe';
  constructor(message: string) {
    super(message);
    this.name = 'BlockedUnsafeEnvironmentError';
  }
}

export class QaConfigError extends Error {
  readonly code = 'config-error';
  constructor(message: string) {
    super(message);
    this.name = 'QaConfigError';
  }
}

/** Resolve + validate the configured environment (conditions 1-2). Throws QaConfigError. */
export function resolveEnvironment(env: NodeJS.ProcessEnv = process.env): TestEnvironment {
  const id = env.QA_ENVIRONMENT;
  if (!id) {
    throw new QaConfigError(
      'QA_ENVIRONMENT is not set. Set it to a registry id from config/environments.ts (see .env.example).',
    );
  }
  const entry = ENVIRONMENTS[id];
  if (!entry) {
    throw new QaConfigError(
      `Unknown QA_ENVIRONMENT "${id}". Known ids: ${Object.keys(ENVIRONMENTS).join(', ')}.`,
    );
  }
  const url = env.QA_GATEWAY_URL;
  if (!url) {
    throw new QaConfigError(
      'QA_GATEWAY_URL is not set. It must exactly match the registry URL for QA_ENVIRONMENT.',
    );
  }
  if (url !== entry.gatewayUrl) {
    throw new QaConfigError(
      `QA_GATEWAY_URL "${url}" does not exactly match the registered URL "${entry.gatewayUrl}" for environment "${id}". Refusing to run against an unidentified target.`,
    );
  }
  return entry;
}

/** True only when environment authorization is `authorized-for-writes` (all 3 conditions). */
export function isWriteAuthorized(
  environment: TestEnvironment,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return environment.authorizedForWrites === true && env.QA_ALLOW_WRITES === 'true';
}

/**
 * Gate for write/destructive suites. Throws BlockedUnsafeEnvironmentError
 * naming every missing condition; callers must invoke this BEFORE any write.
 */
export function assertWriteAllowed(
  environment: TestEnvironment,
  env: NodeJS.ProcessEnv = process.env,
): void {
  const missing: string[] = [];
  if (environment.authorizedForWrites !== true) {
    missing.push(`registry entry "${environment.id}" is not authorizedForWrites`);
  }
  if (env.QA_ALLOW_WRITES !== 'true') {
    missing.push('QA_ALLOW_WRITES is not "true"');
  }
  if (missing.length > 0) {
    throw new BlockedUnsafeEnvironmentError(
      `Write/destructive tests are BLOCKED for environment "${environment.id}": ${missing.join('; ')}. ` +
        'Writes are permitted only in an explicitly authorized disposable test environment.',
    );
  }
}

/** Exit-code mapping shared by scripts (contracts/cli-and-config.md §2). */
export const EXIT_BLOCKED_UNSAFE = 3;
export const EXIT_CONFIG_ERROR = 2;
