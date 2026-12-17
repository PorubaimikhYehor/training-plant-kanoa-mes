# Contract: Playwright Fixtures and Core Client APIs

**Feature**: 012-ignition-kanoa-qa | **Date**: 2026-12-17
**Consumers**: test authors (`ignition-kanoa-qa/tests/**`), page-object authors.
Signature-level contract; bodies belong to the implementation phase.

## 1. Extended test fixtures (`src/core/testing/fixtures.ts`)

Tests import `test` from the framework fixtures module, never bare
`@playwright/test`:

```ts
import { test, expect } from '../../src/core/testing/fixtures';
// also re-exported: expect, permission tags/helpers
```

| Fixture | Type | Contract |
|---|---|---|
| `environment` | `TestEnvironment` (resolved) | Startup-validated environment (data-model rules 1–2). Resolving an unknown env throws before any test body. |
| `assertWriteAllowed()` | `() => void` (helper on fixture set) | Throws `BlockedUnsafeEnvironmentError` unless all three authorization conditions hold. Write/destructive suites call it in a `beforeAll`/fixture; global setup reports the run as `blocked-unsafe`, exit ≠ 0, no test body executes a write (SC-002). |
| `gatewayClient` | `GatewayClient` | Layered health (`checkGateway()`, `checkPerspectiveProject(name)` → `HealthResult`), all with configured timeouts; never throws on unreachable — returns `ok:false` with classified `reason`. |
| `perspectivePage` | `PerspectivePage` (wraps Playwright `Page`) | Opens `{gatewayUrl}/data/perspective/client/{project}` for the test's project, waits for session-ready condition, surfaces session-expired/connection-lost/license-expired states as typed errors/results. Re-authenticates **at most once** per test when `allowReauth` configured. |
| `loginAs(role)` | `(role: Role) => Promise<void>` | Logs in on `perspectivePage` using that role's env secrets; fresh context per test by default. Role state is never shared across roles (FR-011). Missing secret ⇒ config error naming the env var. |
| `apiRequest` | Playwright `APIRequestContext` | For `tests/api/` HTTP-level checks against the configured Gateway base URL. Lazily created; no browser dependency. |
| `sqlClient` | `SqlClient \| null` | `null` unless `QA_DB_ENABLED=true` and DB config complete (then `tests/database/` still skips with reason rather than failing construction). Read-only enforced by wrapper API surface (see §3). Pool closed in teardown. |
| `testData` | `TestDataContext` | `runId`, `nextId(kind)` → `QA-<runId>-…` unique ids; factories `asset()`, `material()`, `productionOrder()` returning deterministic-shape records; auto-registers cleanup obligations. |
| `cleanup` | automatic (worker fixture) | Runs registered cleanups in teardown (pass **and** fail paths); failures become test annotations + non-zero note in the report, never swallowed, never masking the primary assertion failure. |

Permission-negative pattern (FR-011): `loginAs('readonly')` + attempt the
action + assert denial (disabled control, error toast, or unchanged state per
spike-verified literals) + assert no state change via `testData` registry/DB
read where enabled.

## 2. Core client APIs (signatures only)

```ts
// src/core/ignition/gateway-client.ts
interface GatewayClient {
  checkGateway(): Promise<HealthResult>;                    // layers 1–2 (research §4)
  checkPerspectiveProject(project: string): Promise<HealthResult>;
}

// src/core/ignition/perspective-client.ts
interface PerspectiveClient {
  openProject(page: Page, project: PerspectiveProjectConfig): Promise<void>;
  expectSessionReady(page: Page): Promise<void>;            // typed errors on expiry/loss/license
  isSessionErrorVisible(page: Page): Promise<boolean>;
}

// src/core/ignition/session-manager.ts
interface SessionManager {
  login(page: Page, project: PerspectiveProjectConfig, role: Role): Promise<void>;
  // storageState capture/restore ONLY if research §6 spike passes
}

// src/core/database/sql-client.ts  — read-only by construction
interface SqlClient {
  healthCheck(): Promise<boolean>;
  query<T>(sql: string, params: Record<string, unknown>): Promise<T[]>; // parameterized only
  recordExists(sql: string, params): Promise<boolean>;
  close(): Promise<void>;
}

// src/core/kanoa/kanoa-api.ts — EXTENSION POINT ONLY (FR-015)
// No endpoint/function is implemented until verified against KanoaMES 1.15.11
// and, for any Gateway-side helper, Constitution Principle VI approval is
// recorded. Initial implementation exports documented types + a factory that
// throws UnsupportedOperationError with guidance to use browser coverage.
```

## 3. Read-only SQL enforcement

- `SqlClient` exposes no write/update/delete/DDL method; the single `query`
  entry point rejects statements not beginning with `SELECT` (defense in
  depth — the login itself is read-only).
- All values bind via `request.input(name, value)`; string interpolation of
  values into SQL is a review-blocking defect.
- Table/column identifiers come only from schema_verified constants added
  after inspection of the installed database (research §8).

## 4. Page-object contract (`src/pages/**`)

- `common/`: Perspective shell behaviors available to every project —
  session-ready wait, login form (when present), error/session banners,
  toast recognition, generic navigation helpers.
- `kanoa/` and `custom/<project>/`: project-specific objects built **only**
  from spike-captured DOM evidence (research §5); each locator carries a
  comment citing how its stability was verified.
- Page objects expose intent methods (`openAssets()`, `expectLandingVisible()`),
  never raw selector strings to tests. Tests assert business outcomes
  (US5), page objects own implementation details.
- No page object may modify or depend on modified vendor (`kanoaAPP`)
  resources (FR-003).
