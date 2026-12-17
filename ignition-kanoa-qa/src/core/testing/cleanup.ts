import { log } from '../../helpers/logging.js';

/**
 * Per-test cleanup registry (data-model: TestDataRecord lifecycle).
 * Cleanups run in teardown on pass AND fail paths; failures are reported
 * (returned to the fixture, which annotates the test) — never swallowed and
 * never masking the primary assertion failure.
 */
export type CleanupAction = () => Promise<void> | void;

export interface CleanupFailure {
  label: string;
  message: string;
}

export class CleanupRegistry {
  private readonly entries: { label: string; action: CleanupAction; done: boolean }[] = [];

  register(label: string, action: CleanupAction): void {
    this.entries.push({ label, action, done: false });
  }

  /** Idempotent: already-cleaned entries are skipped on rerun. */
  async runAll(context: { runId?: string } = {}): Promise<CleanupFailure[]> {
    const failures: CleanupFailure[] = [];
    // LIFO so dependents created later are removed first.
    for (let i = this.entries.length - 1; i >= 0; i -= 1) {
      const entry = this.entries[i];
      if (!entry || entry.done) continue;
      try {
        await entry.action();
        entry.done = true;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        failures.push({ label: entry.label, message });
        log.error('cleanup failed', { ...context, cleanup: entry.label, error: message });
      }
    }
    return failures;
  }
}
