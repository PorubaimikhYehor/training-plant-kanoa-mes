import { expect, type Page } from '@playwright/test';
import {
  perspectiveClientPath,
  projectTimeouts,
  type PerspectiveProjectConfig,
} from '../../../config/projects.js';
import { log } from '../../helpers/logging.js';
import type { HealthReason } from './gateway-client.js';

/**
 * Perspective session handling (FR-007/FR-008).
 *
 * Session-ready (layer 3, authoritative) means: the client booted and either
 * (a) a configured landing expectation is visible, or (b) when no landing
 * literal is configured yet (pre-spike), the app shell/login surface rendered
 * without a session error. Known environment failure modes are classified
 * distinctly (license-expired vs session-lost) so operators don't chase
 * phantom product regressions.
 */
export class PerspectiveSessionError extends Error {
  readonly reason: HealthReason;
  constructor(reason: HealthReason, message: string) {
    super(message);
    this.name = 'PerspectiveSessionError';
    this.reason = reason;
  }
}

const LICENSE_EXPIRED_PATTERN = /license expired|kanoa ops license/i;
const SESSION_ERROR_PATTERN =
  // NOTE: "No Connection to Gateway" is deliberately excluded — spike-verified
  // (kanoaTablet) to exist in the DOM/status header even on a healthy,
  // connected sign-in surface, so it is not a reliable failure signal.
  /session (has )?expired|connection (lost|closed|failed)|websocket.*(closed|error)|unable to connect|contact your (system )?administrator|error loading resources|project fetch failed|will attempt refresh/i;

async function bodyText(page: Page): Promise<string> {
  try {
    return (await page.locator('body').innerText({ timeout: 2_000 })) ?? '';
  } catch {
    return '';
  }
}

/** Classify currently visible Perspective error surfaces, if any. */
export async function classifyVisibleError(page: Page): Promise<HealthReason | undefined> {
  const text = await bodyText(page);
  if (LICENSE_EXPIRED_PATTERN.test(text)) return 'license-expired';
  if (SESSION_ERROR_PATTERN.test(text)) return 'session-lost';
  return undefined;
}

export interface PerspectiveClient {
  openProject(page: Page, project: PerspectiveProjectConfig): Promise<void>;
  expectSessionReady(page: Page, project: PerspectiveProjectConfig): Promise<void>;
  isSessionErrorVisible(page: Page): Promise<boolean>;
}

export function createPerspectiveClient(baseUrl: string): PerspectiveClient {
  const origin = baseUrl.replace(/\/+$/, '');
  return {
    async openProject(page, project) {
      const url = `${origin}${perspectiveClientPath(project.name)}`;
      const timeouts = projectTimeouts(project);
      log.info('opening perspective project', { project: project.name, url });
      await page.goto(url, { timeout: timeouts.navigationMs, waitUntil: 'domcontentloaded' });
    },

    async expectSessionReady(page, project) {
      const timeouts = projectTimeouts(project);
      const landing = project.landingExpectation;
      try {
        if (landing?.text) {
          await expect(page.locator('body')).toContainText(landing.text, {
            timeout: timeouts.sessionReadyMs,
            ignoreCase: true,
          });
        } else if (landing?.role && landing?.name) {
          await expect(page.getByRole(landing.role as never, { name: landing.name })).toBeVisible({
            timeout: timeouts.sessionReadyMs,
          });
        } else {
          // Boot-complete fallback (spike-verified 2026-12-17): the client
          // first renders a "Loading project / Authenticating / Connecting"
          // splash with non-empty body text — that is NOT session-ready.
          // Ready = splash gone AND (login surface OR any app control visible),
          // with classified errors surfacing fast instead of timing out.
          await expect
            .poll(
              async () => {
                // Ready surfaces first: a persistent connection banner can
                // coexist with a usable sign-in/app surface (spike-verified
                // on kanoaTablet), so classification must not mask readiness.
                const password = page.locator('input[type="password"]');
                if (
                  (await password.count()) > 0 &&
                  (await password
                    .first()
                    .isVisible()
                    .catch(() => false))
                ) {
                  return true;
                }
                const buttons = page.getByRole('button');
                const buttonCount = await buttons.count();
                for (let i = 0; i < Math.min(buttonCount, 10); i += 1) {
                  if (
                    await buttons
                      .nth(i)
                      .isVisible()
                      .catch(() => false)
                  )
                    return true;
                }
                const text = await bodyText(page);
                const stillBooting = /loading project|authenticating|synchronizing/i.test(text);
                const ready = !stillBooting && text.trim().length > 0 && buttonCount > 0;
                if (ready) return true;
                // Not ready yet: license expiry is terminal — fail fast.
                // Session/connection errors are often transient (Gateway
                // auto-refresh; spike-observed 500s under load) — keep
                // polling until timeout; the catch block classifies the rest.
                const visible = await classifyVisibleError(page);
                if (visible === 'license-expired')
                  throw new PerspectiveSessionError(visible, `Perspective error: ${visible}`);
                return false;
              },
              {
                timeout: timeouts.sessionReadyMs,
                message: `Perspective session did not become ready for ${project.name}`,
              },
            )
            .toBe(true);
        }
      } catch (err) {
        if (err instanceof PerspectiveSessionError) throw err;
        const visible = await classifyVisibleError(page);
        if (visible) {
          throw new PerspectiveSessionError(
            visible,
            `Perspective project ${project.name} failed with classified error "${visible}"`,
          );
        }
        throw err;
      }
    },

    async isSessionErrorVisible(page) {
      return (await classifyVisibleError(page)) !== undefined;
    },
  };
}
