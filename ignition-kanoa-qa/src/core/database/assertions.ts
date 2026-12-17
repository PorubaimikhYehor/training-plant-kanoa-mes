import { expect } from '@playwright/test';
import type { SqlClient } from './sql-client.js';

/**
 * Read-only database assertions (FR-019).
 * Identifiers passed here MUST be schema-verified constants reviewed against
 * the installed KanoaMES 1.15.11 database (research.md §8) — never literals
 * copied from guesses, never user/test input interpolated into SQL text.
 */
export async function expectRecordExists(
  sql: SqlClient | null,
  statement: string,
  params: Record<string, unknown>,
  label: string,
): Promise<void> {
  expect(sql, `SQL client unavailable while asserting: ${label}`).not.toBeNull();
  const exists = await (sql as SqlClient).recordExists(statement, params);
  expect(exists, `expected record to exist: ${label}`).toBe(true);
}

export async function expectRecordAbsent(
  sql: SqlClient | null,
  statement: string,
  params: Record<string, unknown>,
  label: string,
): Promise<void> {
  expect(sql, `SQL client unavailable while asserting: ${label}`).not.toBeNull();
  const exists = await (sql as SqlClient).recordExists(statement, params);
  expect(exists, `expected record NOT to exist: ${label}`).toBe(false);
}
