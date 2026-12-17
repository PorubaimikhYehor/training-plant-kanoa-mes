/**
 * Kanoa API extension point — INTENTIONALLY UNIMPLEMENTED (FR-014/FR-015).
 *
 * Kanoa's `system.kanoa.*` scripting API executes inside the Ignition
 * Gateway (Jython 2.7); it can never be imported or executed from Node.js.
 * No endpoint, function name, table, or relationship may be added here until
 * it is verified against the installed KanoaMES 1.15.11 and repository
 * contracts. Any future Gateway-side test helper additionally requires
 * explicit approval under Constitution Principle VI (Kanoa-first), must be
 * restricted (no arbitrary script execution), and — if HTTP-exposed via
 * WebDev — must justify auth/HTTPS per Constitution Principle II.
 *
 * Until then: use browser-level coverage. This factory fails loudly so a
 * test can never silently pretend an API integration exists.
 */
export class UnsupportedKanoaApiError extends Error {
  constructor(capability: string) {
    super(
      `Kanoa API capability "${capability}" is not implemented: no verified Gateway-side ` +
        'integration exists yet. Use browser-level coverage (see src/pages/kanoa/) or ' +
        'record a Constitution Principle VI approval + verified contract first.',
    );
    this.name = 'UnsupportedKanoaApiError';
  }
}

export interface KanoaApi {
  /** Placeholder surface — implementations must be verified, see header. */
  assertCapabilityAvailable(capability: string): void;
}

export function createKanoaApi(): KanoaApi {
  return {
    assertCapabilityAvailable(capability: string): never {
      throw new UnsupportedKanoaApiError(capability);
    },
  };
}
