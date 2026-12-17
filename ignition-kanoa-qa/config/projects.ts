import type { Role } from './users.js';

/**
 * Perspective project registry (data-model: PerspectiveProjectConfig).
 *
 * Client URL is always derived: `{gatewayUrl}/data/perspective/client/{name}`.
 * `landingExpectation` / `authMode` values are filled ONLY from DOM-spike
 * evidence against the running Gateway (research.md §5, task T020/T026) —
 * never invented. Fields marked TODO(spike) are intentionally unset until then;
 * smoke specs assert session-ready instead of a landing literal while unset.
 */
export type ProjectKind = 'kanoa' | 'custom';

export interface ProjectTimeouts {
  navigationMs: number;
  sessionReadyMs: number;
  assertionMs: number;
}

export interface PerspectiveProjectConfig {
  /** Ignition Perspective project name (path segment of the client URL). */
  name: string;
  kind: ProjectKind;
  /** Role used by smoke tests for this project; overridable per test. */
  defaultRole: Role;
  /** Per-project auth behavior (FR-012), spike-verified. */
  authMode: 'perspective-login' | 'none';
  /**
   * Post-open/post-login assertion target, e.g. { text: '...' } or a role/name.
   * Optional access strings are matched against page content case-insensitively.
   */
  landingExpectation?: {
    text?: string;
    role?: string;
    name?: string;
  };
  timeouts: Partial<ProjectTimeouts>;
}

export const DEFAULT_TIMEOUTS: ProjectTimeouts = {
  navigationMs: 30_000,
  sessionReadyMs: 60_000,
  assertionMs: 15_000,
};

export const PROJECTS: PerspectiveProjectConfig[] = [
  {
    name: 'kanoaMES',
    kind: 'kanoa',
    defaultRole: 'administrator',
    // Spike (2026-12-17, local stack): project boots unauthenticated into a
    // View-Only session landing on "Welcome to Kanoa MES". loginAs() is a
    // no-op when no login surface is presented (see session-manager.ts);
    // authenticated landing literals are refined once role users are provisioned.
    authMode: 'perspective-login',
    landingExpectation: { text: 'Welcome to Kanoa MES' },
    timeouts: {},
  },
  {
    name: 'kanoaCustom',
    kind: 'custom',
    defaultRole: 'administrator',
    // TODO(spike T026)
    authMode: 'perspective-login',
    timeouts: {},
  },
  {
    // US4 drill (T031): existing runnable project onboarded by config only.
    // Client shell verified HTTP 200 on the local stack 2026-12-17.
    name: 'kanoaTablet',
    kind: 'custom',
    defaultRole: 'administrator',
    authMode: 'perspective-login',
    timeouts: {},
  },
];

export function getProject(name: string): PerspectiveProjectConfig {
  const found = PROJECTS.find((p) => p.name === name);
  if (!found) throw new Error(`Unknown Perspective project "${name}" in config/projects.ts`);
  return found;
}

export function projectTimeouts(project: PerspectiveProjectConfig): ProjectTimeouts {
  return { ...DEFAULT_TIMEOUTS, ...project.timeouts };
}

export function perspectiveClientPath(projectName: string): string {
  return `/data/perspective/client/${projectName}`;
}
