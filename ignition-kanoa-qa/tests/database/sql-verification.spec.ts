import { expect, test } from '../../src/core/testing/fixtures.js';
import { expectRecordExists } from '../../src/core/database/assertions.js';

/**
 * Optional read-only SQL verification (FR-018/FR-019).
 * Skips with a clear reason unless QA_DB_ENABLED=true and QA_DB_* (read-only
 * login) are configured — UI suites are unaffected either way (SC-006).
 * Kanoa-internal objects are asserted on only after schema verification
 * against the installed KanoaMES 1.15.11 database (research.md §8) — see the
 * schema-verified test below. The qa_readonly login must hold the
 * db_datareader fixed role (note: no underscore) to read Kanoa tables;
 * write attempts are denied at the permission level (Msg 229).
 */
test.describe('SQL Server read-only verification', () => {
  test('connection health check via parameterized SELECT', async ({ sqlClient }) => {
    test.skip(
      sqlClient === null,
      'database verification disabled (set QA_DB_ENABLED=true + QA_DB_* read-only login)',
    );
    expect(sqlClient).not.toBeNull();
    const healthy = await (sqlClient as NonNullable<typeof sqlClient>).healthCheck();
    expect(healthy).toBe(true);
  });

  test('parameterized record-existence assertion', async ({ sqlClient }) => {
    test.skip(
      sqlClient === null,
      'database verification disabled (set QA_DB_ENABLED=true + QA_DB_* read-only login)',
    );
    await expectRecordExists(sqlClient, 'SELECT 1 AS found', {}, 'connectivity probe SELECT 1');
  });

  // Schema-verified against the installed KanoaMES 1.15.11 database
  // 2026-12-17 (sys.objects inspection): sec.[user] and mes.asset exist in
  // this install. Identifiers are bound as parameters, never interpolated.
  test('schema-verified Kanoa objects are visible (and readable) to the read-only login', async ({
    sqlClient,
  }) => {
    test.skip(
      sqlClient === null,
      'database verification disabled (set QA_DB_ENABLED=true + QA_DB_* read-only login)',
    );
    await expectRecordExists(
      sqlClient,
      "SELECT OBJECT_ID(@obj, N'U') AS found",
      { obj: 'sec.[user]' },
      'sec.[user] table exists in installed Kanoa schema',
    );
    const assets = await (sqlClient as NonNullable<typeof sqlClient>).query<{ n: number }>(
      'SELECT COUNT(*) AS n FROM mes.asset',
      {},
    );
    expect(assets[0]?.n ?? -1).toBeGreaterThanOrEqual(0);
  });

  test('write statements are rejected by the read-only client', async ({ sqlClient }) => {
    test.skip(
      sqlClient === null,
      'database verification disabled (set QA_DB_ENABLED=true + QA_DB_* read-only login)',
    );
    await expect(
      (sqlClient as NonNullable<typeof sqlClient>).query('DELETE FROM dbo.anything', {}),
    ).rejects.toThrow(/read-only/);
  });
});
