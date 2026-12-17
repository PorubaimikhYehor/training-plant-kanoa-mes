/**
 * Test environment registry (data-model: TestEnvironment).
 *
 * Authorization is never inferred from hostname substrings. Effective write
 * permission requires ALL of: registry `authorizedForWrites: true`,
 * `QA_GATEWAY_URL` exactly matching the entry below, and
 * `QA_ALLOW_WRITES=true` in the process environment (see src/core/testing/safety.ts).
 */
export interface TestEnvironment {
  /** Registry key selected by QA_ENVIRONMENT. Unknown id => fail fast, no run. */
  id: string;
  /** Gateway base URL. Must exactly equal QA_GATEWAY_URL for a run to proceed. */
  gatewayUrl: string;
  /** Committed flag. Absent/false => treated as NOT authorized (fail-safe default). */
  authorizedForWrites: boolean;
  /** Optional SQL Server endpoint defaults for this environment. */
  database?: {
    host: string;
    port: number;
    name: string;
  };
}

export const ENVIRONMENTS: Readonly<Record<string, TestEnvironment>> = {
  // Disposable local Docker/Podman dev stack from this repository
  // (docker-compose.yaml: gateway service `kanoa`, command name `kanoa-local-dev`).
  // Host URL is http://localhost:8088; in the QA container it is http://kanoa:8088 —
  // those are registered as separate entries because authorization requires an
  // exact URL match, and each deployment shape is authorized explicitly.
  'local-dev': {
    id: 'local-dev',
    gatewayUrl: 'http://localhost:8088',
    authorizedForWrites: true,
    database: { host: 'localhost', port: 1433, name: 'kanoa' },
  },
  'local-dev-container': {
    id: 'local-dev-container',
    gatewayUrl: 'http://kanoa:8088',
    authorizedForWrites: true,
    database: { host: 'db', port: 1433, name: 'kanoa' },
  },
  // Example of a read-only environment shape: deliberately NOT authorized for
  // writes. Copy/adapt per deployment; never flip a production entry to true.
  'shared-readonly': {
    id: 'shared-readonly',
    gatewayUrl: 'http://127.0.0.1:9',
    authorizedForWrites: false,
  },
};

export type EnvironmentId = keyof typeof ENVIRONMENTS;
