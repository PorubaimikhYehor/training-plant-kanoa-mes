import { perspectiveClientPath } from '../../../config/projects.js';
import { log } from '../../helpers/logging.js';

/**
 * Layered Gateway health checks (research.md §4 — no endpoint is assumed):
 *   layer 1: HTTP reachability of the Gateway base URL
 *   layer 2: HTTP GET of /data/perspective/client/{projectName} loadable
 *   layer 3 (browser, perspective-client.ts): session-ready — authoritative
 * Failures are returned as classified HealthResults, never thrown on
 * unreachable targets.
 */
export type HealthReason =
  | 'ok'
  | 'unreachable'
  | 'timeout'
  | 'http-error'
  | 'session-lost'
  | 'license-expired'
  | 'auth-failed';

export interface HealthResult {
  target: string;
  layer: 'reachability' | 'client-http' | 'session-ready';
  ok: boolean;
  reason: HealthReason;
  detail?: string;
  durationMs: number;
  checkedAt: string;
}

export interface GatewayClientOptions {
  baseUrl: string;
  /** Per-request timeout in ms. */
  timeoutMs?: number;
  /** Injectable fetch for tests (defaults to global fetch). */
  fetchFn?: typeof fetch;
}

export class GatewayClient {
  readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(options: GatewayClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  private async timedFetch(url: string): Promise<{ status: number; text: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchFn(url, { signal: controller.signal, redirect: 'follow' });
      return { status: res.status, text: await res.text() };
    } finally {
      clearTimeout(timer);
    }
  }

  private classifyError(err: unknown): Pick<HealthResult, 'reason' | 'detail'> {
    if (
      err instanceof Error &&
      (err.name === 'AbortError' || /abort|timed?\s*out/i.test(err.message))
    ) {
      return { reason: 'timeout', detail: err.message };
    }
    return { reason: 'unreachable', detail: err instanceof Error ? err.message : String(err) };
  }

  /** Layer 1: Gateway base URL answers HTTP (any status < 500 counts as reachable). */
  async checkGateway(): Promise<HealthResult> {
    const started = Date.now();
    const base: Omit<HealthResult, 'ok' | 'reason' | 'durationMs' | 'checkedAt'> = {
      target: this.baseUrl,
      layer: 'reachability',
    };
    try {
      const { status } = await this.timedFetch(`${this.baseUrl}/`);
      const ok = status < 500;
      const result: HealthResult = {
        ...base,
        ok,
        reason: ok ? 'ok' : 'http-error',
        detail: `HTTP ${status}`,
        durationMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
      };
      log.info('gateway health check', { target: result.target, ok, reason: result.reason });
      return result;
    } catch (err) {
      const { reason, detail } = this.classifyError(err);
      return {
        ...base,
        ok: false,
        reason,
        detail,
        durationMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
      };
    }
  }

  /** Layer 2: Perspective client shell loads for a project (404 => unknown project is a real failure here). */
  async checkPerspectiveProject(projectName: string): Promise<HealthResult> {
    const started = Date.now();
    const path = perspectiveClientPath(projectName);
    const base: Omit<HealthResult, 'ok' | 'reason' | 'durationMs' | 'checkedAt'> = {
      target: projectName,
      layer: 'client-http',
    };
    try {
      const { status } = await this.timedFetch(`${this.baseUrl}${path}`);
      const ok = status >= 200 && status < 400;
      const result: HealthResult = {
        ...base,
        ok,
        reason: ok ? 'ok' : 'http-error',
        detail: `HTTP ${status} on ${path}`,
        durationMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
      };
      log.info('perspective client check', { target: projectName, ok, reason: result.reason });
      return result;
    } catch (err) {
      const { reason, detail } = this.classifyError(err);
      return {
        ...base,
        ok: false,
        reason,
        detail,
        durationMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
      };
    }
  }
}
