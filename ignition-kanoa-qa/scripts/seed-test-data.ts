/**
 * Seed-test-data entry point (T025 stub, completed by US5/T034 factories).
 *
 * SAFETY: refuses to run (exit 3) unless ALL write-authorization conditions
 * hold (registry flag + exact URL match + QA_ALLOW_WRITES=true). When
 * authorized, delegates to browser-driven seeding through the application
 * UI — never direct Kanoa table writes.
 */
import { config as loadDotenv } from 'dotenv';
loadDotenv({ quiet: true });

import { log } from '../src/helpers/logging.js';
import {
  BlockedUnsafeEnvironmentError,
  EXIT_BLOCKED_UNSAFE,
  EXIT_CONFIG_ERROR,
  QaConfigError,
  assertWriteAllowed,
  resolveEnvironment,
} from '../src/core/testing/safety.js';

function main(): number {
  let environment;
  try {
    environment = resolveEnvironment();
    assertWriteAllowed(environment);
  } catch (err) {
    if (err instanceof BlockedUnsafeEnvironmentError) {
      log.error('seed blocked: unsafe environment', { error: err.message });
      console.error(`BLOCKED: ${err.message}`);
      return EXIT_BLOCKED_UNSAFE;
    }
    if (err instanceof QaConfigError) {
      log.error('seed config error', { error: err.message });
      console.error(`CONFIG ERROR: ${err.message}`);
      return EXIT_CONFIG_ERROR;
    }
    throw err;
  }

  console.log(
    `Authorized environment "${environment.id}" confirmed. ` +
      'Record seeding via the application UI is implemented with the US5 factories (T034); ' +
      'this stub intentionally creates no data yet.',
  );
  return 0;
}

process.exit(main());
