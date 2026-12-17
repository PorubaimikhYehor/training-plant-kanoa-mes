/**
 * Test identity registry (data-model: TestUser / Role).
 *
 * Stores env var NAMES only — never secret values. Values come from .env
 * (gitignored) or CI secrets.
 */
export const ROLES = [
  'administrator',
  'supervisor',
  'operator',
  'qualityInspector',
  'maintenanceTechnician',
  'readonly',
] as const;

export type Role = (typeof ROLES)[number];

/** Role -> secret env var names. Keep in sync with .env.example. */
export const ROLE_ENV_VARS: Record<Role, { username: string; password: string }> = {
  administrator: { username: 'QA_USER_ADMIN_USERNAME', password: 'QA_USER_ADMIN_PASSWORD' },
  supervisor: { username: 'QA_USER_SUPERVISOR_USERNAME', password: 'QA_USER_SUPERVISOR_PASSWORD' },
  operator: { username: 'QA_USER_OPERATOR_USERNAME', password: 'QA_USER_OPERATOR_PASSWORD' },
  qualityInspector: { username: 'QA_USER_QUALITY_USERNAME', password: 'QA_USER_QUALITY_PASSWORD' },
  maintenanceTechnician: {
    username: 'QA_USER_MAINTENANCE_USERNAME',
    password: 'QA_USER_MAINTENANCE_PASSWORD',
  },
  readonly: { username: 'QA_USER_READONLY_USERNAME', password: 'QA_USER_READONLY_PASSWORD' },
};

export interface RoleCredentials {
  username: string;
  password: string;
}

/**
 * Resolve credentials for a role from the environment.
 * Returns undefined when either var is unset/empty (callers decide: skip vs fail).
 * Never logs values.
 */
export function getRoleCredentials(role: Role): RoleCredentials | undefined {
  const names = ROLE_ENV_VARS[role];
  const username = process.env[names.username];
  const password = process.env[names.password];
  if (!username || !password) return undefined;
  return { username, password };
}

/** Names of the env vars a role needs — safe to print in errors (values are not). */
export function missingCredentialVarNames(role: Role): string[] {
  const names = ROLE_ENV_VARS[role];
  const missing: string[] = [];
  if (!process.env[names.username]) missing.push(names.username);
  if (!process.env[names.password]) missing.push(names.password);
  return missing;
}
