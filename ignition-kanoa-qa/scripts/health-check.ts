/**
 * Standalone layered Gateway/Perspective health probe (T019).
 * Exit codes: 0 healthy | 1 unreachable/timeout/http-error | 2 config error.
 * Run:  npm run health-check   (from ignition-kanoa-qa/)
 */
import { config as loadDotenv } from 'dotenv';
loadDotenv({ quiet: true });

import { PROJECTS } from '../config/projects.js';
import { GatewayClient } from '../src/core/ignition/gateway-client.js';
import { log } from '../src/helpers/logging.js';
import {
  EXIT_CONFIG_ERROR,
  QaConfigError,
  resolveEnvironment,
} from '../src/core/testing/safety.js';

async function main(): Promise<number> {
  let environment;
  try {
    environment = resolveEnvironment();
  } catch (err) {
    if (err instanceof QaConfigError) {
      log.error('qa config error', { error: err.message });
      console.error(`CONFIG ERROR: ${err.message}`);
      return EXIT_CONFIG_ERROR;
    }
    throw err;
  }

  const client = new GatewayClient({ baseUrl: environment.gatewayUrl });
  let failed = false;

  const gateway = await client.checkGateway();
  console.log(
    `gateway [${gateway.layer}] ok=${gateway.ok} reason=${gateway.reason} ${gateway.detail ?? ''} (${gateway.durationMs}ms)`,
  );
  if (!gateway.ok) failed = true;

  for (const project of PROJECTS) {
    const result = await client.checkPerspectiveProject(project.name);
    console.log(
      `project ${project.name} [${result.layer}] ok=${result.ok} reason=${result.reason} ${result.detail ?? ''} (${result.durationMs}ms)`,
    );
    if (!result.ok) failed = true;
  }

  return failed ? 1 : 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
