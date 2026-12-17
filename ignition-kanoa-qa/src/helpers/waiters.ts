import { expect, type Page } from '@playwright/test';

/**
 * Condition-based waits only (FR-008/FR-009). Fixed sleeps are deliberately
 * NOT provided: Perspective content is tag/reactive-driven and must be
 * awaited by observable condition with a configurable timeout.
 */
export interface WaitOptions {
  timeoutMs?: number;
  /** Human label included in timeout diagnostics. */
  label?: string;
}

/** Poll a condition until truthy or timeout. Returns the truthy value. */
export async function waitForCondition<T>(
  probe: () => Promise<T | false | null | undefined>,
  options: WaitOptions = {},
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const label = options.label ?? 'condition';
  let lastError: unknown;
  try {
    await expect
      .poll(
        async () => {
          try {
            return Boolean(await probe());
          } catch (err) {
            lastError = err;
            return false;
          }
        },
        { timeout: timeoutMs, message: `Timed out waiting for ${label}` },
      )
      .toBe(true);
  } catch (err) {
    const detail = lastError instanceof Error ? ` Last probe error: ${lastError.message}` : '';
    throw new Error(`Timed out waiting for ${label} after ${timeoutMs}ms.${detail}`, {
      cause: err,
    });
  }
  const value = await probe();
  return value as T;
}

/** Wait until page visible text contains (case-insensitive) the expected snippet. */
export async function waitForPageText(
  page: Page,
  expectedText: string,
  options: WaitOptions = {},
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  await expect(page.locator('body')).toContainText(expectedText, {
    timeout: timeoutMs,
    ignoreCase: true,
  });
}
