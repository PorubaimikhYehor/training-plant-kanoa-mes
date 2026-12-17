import sql from 'mssql';

/**
 * Read-only SQL Server verification client (FR-018/FR-019).
 *
 * Safety by construction:
 *  - exposes no write/DDL method; the single query entry point rejects
 *    statements not beginning with SELECT;
 *  - every value is bound via request.input() parameterization — string
 *    interpolation of values into SQL is a review-blocking defect;
 *  - credentials come from QA_DB_* env vars and MUST be a read-only login
 *    (see README provisioning notes). The application stack SA account must
 *    never be used here.
 * Pool is created lazily and closed by the fixture teardown.
 */
export interface SqlConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export function sqlConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  defaults?: { host: string; port: number; name: string },
): SqlConfig | undefined {
  if (env.QA_DB_ENABLED !== 'true') return undefined;
  const host = env.QA_DB_HOST ?? defaults?.host;
  const user = env.QA_DB_USER;
  const password = env.QA_DB_PASSWORD;
  if (!host || !user || !password) return undefined;
  return {
    host,
    port: Number(env.QA_DB_PORT ?? defaults?.port ?? 1433),
    database: env.QA_DB_NAME ?? defaults?.name ?? 'kanoa',
    user,
    password,
  };
}

const SELECT_ONLY = /^\s*SELECT\b/i;

export class SqlClient {
  private pool: sql.ConnectionPool | undefined;
  private poolPromise: Promise<sql.ConnectionPool> | undefined;

  constructor(private readonly config: SqlConfig) {}

  private async getPool(): Promise<sql.ConnectionPool> {
    if (!this.poolPromise) {
      this.poolPromise = sql.connect({
        server: this.config.host,
        port: this.config.port,
        database: this.config.database,
        user: this.config.user,
        password: this.config.password,
        options: { encrypt: false, trustServerCertificate: true },
        pool: { max: 2, min: 0, idleTimeoutMillis: 10_000 },
      });
    }
    this.pool = await this.poolPromise;
    return this.pool;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const rows = await this.query<{ ok: number }>('SELECT 1 AS ok', {});
      return rows[0]?.ok === 1;
    } catch {
      return false;
    }
  }

  /**
   * Parameterized read-only query. `params` values are bound by name;
   * identifiers (tables/columns) must come from schema-verified constants.
   */
  async query<T>(statement: string, params: Record<string, unknown>): Promise<T[]> {
    if (!SELECT_ONLY.test(statement)) {
      throw new Error(
        'SqlClient is read-only: only SELECT statements are accepted. Writes must go through the application.',
      );
    }
    const pool = await this.getPool();
    const request = pool.request();
    for (const [name, value] of Object.entries(params)) {
      request.input(name, value as never);
    }
    const result = await request.query<T>(statement);
    return result.recordset;
  }

  async recordExists(statement: string, params: Record<string, unknown>): Promise<boolean> {
    const rows = await this.query<{ found: number }>(statement, params);
    const first = rows[0];
    return first !== undefined && Number(Object.values(first)[0] ?? 0) > 0;
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.close().catch(() => undefined);
      this.pool = undefined;
      this.poolPromise = undefined;
    }
  }
}
