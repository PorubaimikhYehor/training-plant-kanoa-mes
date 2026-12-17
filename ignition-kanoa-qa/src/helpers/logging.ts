/**
 * Structured run/test logging. One JSON object per line on stdout.
 * Secret-shaped values are redacted defensively: log context objects, never
 * raw credential values (FR-010/SC-008).
 */
export interface LogContext {
  runId?: string;
  environmentId?: string;
  project?: string;
  suite?: string;
  test?: string;
  [key: string]: unknown;
}

const SECRET_KEY_PATTERN = /password|passwd|secret|token|api[-_]?key/i;

function redact(value: unknown): unknown {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SECRET_KEY_PATTERN.test(k) ? '[redacted]' : redact(v);
    }
    return out;
  }
  return value;
}

export function logLine(
  level: 'info' | 'warn' | 'error',
  message: string,
  ctx: LogContext = {},
): void {
  const line = {
    ts: new Date().toISOString(),
    level,
    message,
    ...(redact(ctx) as Record<string, unknown>),
  };
  const text = JSON.stringify(line);
  if (level === 'error') console.error(text);
  else if (level === 'warn') console.warn(text);
  else console.log(text);
}

export const log = {
  info: (message: string, ctx?: LogContext) => logLine('info', message, ctx),
  warn: (message: string, ctx?: LogContext) => logLine('warn', message, ctx),
  error: (message: string, ctx?: LogContext) => logLine('error', message, ctx),
};
