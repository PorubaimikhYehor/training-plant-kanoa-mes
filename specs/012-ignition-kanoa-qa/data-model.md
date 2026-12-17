# Data Model: Ignition-Kanoa Automated QA Framework

**Feature**: 012-ignition-kanoa-qa | **Date**: 2026-12-17
**Source**: [spec.md](./spec.md) Key Entities · [plan.md](./plan.md)

This feature introduces **no application database schema**. The model below
describes the QA framework's own configuration/run-time entities (TypeScript
types in `ignition-kanoa-qa/config/` and `src/core/`) and their validation
rules. Test data records are created *through the application under test*;
the framework tracks only their identifiers and cleanup obligations.

## Entities

### TestEnvironment (`config/environments.ts`)

| Field | Type | Rules |
|---|---|---|
| `id` | string (registry key) | Required; selected by `QA_ENVIRONMENT`. Unknown id ⇒ **fail fast, no run**. |
| `gatewayUrl` | string (URL) | Required; must exactly equal `QA_GATEWAY_URL` for the run to proceed (authorization condition 2, research §7). |
| `database` | `{ host, port, name, enabledByDefault }` \| `undefined` | Optional; DB tests skip when framework-level `QA_DB_ENABLED` is not `true`. DB name defaults to existing `kanoa`. |
| `authorizedForWrites` | boolean | Committed registry flag. `true` only for environments the owner has designated as disposable test environments (inaugural: local dev stack). Absent/false ⇒ treated as **not authorized** (fail-safe default). |
| `allowWritesEnv` | derived | Effective write permission = `authorizedForWrites && QA_GATEWAY_URL matches && process.env.QA_ALLOW_WRITES === 'true'`. All three required. |

**State**: `unidentified` (no matching registry entry) → `identified-readonly`
(conditions 1–2) → `authorized-for-writes` (conditions 1–3). No transition
authenticates by hostname substring, ever.

### PerspectiveProjectConfig (`config/projects.ts`)

| Field | Type | Rules |
|---|---|---|
| `name` | string | Ignition Perspective project name; client URL is derived: `{gatewayUrl}/data/perspective/client/{name}` (FR-005). Registry key; one Playwright project per entry. |
| `displayName` | string | Human label for reports. |
| `defaultRole` | Role | Role used by smoke tests for this project; overridable per test. |
| `authMode` | `'perspective-login'` \| `'none'` | Per-project (FR-012). `'none'` only where the project genuinely needs no login, verified at spike time. |
| `landingExpectation` | `{ text?: string; role?: string; name?: string }` | Post-login/post-open assertion target, filled from the inspected DOM (research §5); never invented. |
| `timeouts` | `{ navigationMs, sessionReadyMs, assertionMs }` | Optional overrides; framework defaults apply otherwise. |
| `pageObjects` | reference | Project-specific page object set under `src/pages/{kanoa,custom}/` (extension point, FR-016). |

**Relationship**: Many projects → one Gateway/environment. Adding a project =
new registry entry + page objects + tests; core code unchanged (SC-004).

### TestUser / Role (`config/users.ts`)

| Field | Type | Rules |
|---|---|---|
| `role` | enum: `administrator` \| `supervisor` \| `operator` \| `qualityInspector` \| `maintenanceTechnician` \| `readonly` | Fixed six-role set (FR-010). |
| `usernameEnv` / `passwordEnv` | string (env var **names**, e.g. `QA_USER_ADMIN_USERNAME`) | Registry stores names only; values come from `.env`/CI secrets. Missing value at login ⇒ clear config failure, secret never logged. |
| `authStatePath` | string \| undefined | Per-(project × role) `storageState` file under `.auth/` — only if research §6 spike passes; never shared across roles (FR-011). |

### TestRun

| Field | Type | Rules |
|---|---|---|
| `runId` | string | Unique per invocation, embedded in every test-data ID and log line. Generated at global setup. |
| `environmentId`, `projectNames[]`, `suites[]` | — | Selection snapshot for the report header. |
| `startedAt` / `finishedAt` | timestamp | From Playwright reporter. |
| `outcome` | `passed` \| `failed` \| `blocked-unsafe` \| `skipped-config` | `blocked-unsafe` = safety gate refused write suites (SC-002 evidence). |

### TestDataRecord (`src/core/testing/test-data.ts`)

| Field | Type | Rules |
|---|---|---|
| `id` | string | `QA-<runId>-<counter>-<slug>`; unique across parallel workers (worker index included). Deterministic shape, unique identity (FR-020/021). |
| `kind` | `asset` \| `material` \| `productionOrder` \| `user` \| … | Factory-selected; fields per kind validated before any UI write. |
| `createdVia` | `'ui'` \| `'api-verified'` | Writes via supported application functionality only (FR-019/Constitution IV); never direct Kanoa table writes. |
| `cleanup` | `{ strategy: 'delete-via-ui' \| 'mark-only' \| 'none-verified', status }` | `none-verified` is explicit documentation where no safe supported removal exists — never silently assumed deletable. |
| `status` | `planned` → `created` → `verified` → `cleaned` \| `cleanup-failed` | Cleanup failure is reported as a test annotation/failure note, never swallowed (US5 scenario 3). Idempotent: re-running cleanup for a `cleaned` record is a no-op. |

### HealthResult

| Field | Type | Rules |
|---|---|---|
| `target` | `gateway` \| project name | |
| `layer` | `reachability` \| `client-http` \| `session-ready` | Layered per research §4; authoritative pass = `session-ready`. |
| `ok` | boolean | With `reason` on failure distinguishing `unreachable` / `timeout` / `session-lost` / `license-expired` / `auth-failed`. |
| `durationMs`, `checkedAt` | — | Recorded in structured log + report attachments. |

### EvidenceArtifact

Path-typed references produced by Playwright config: HTML report directory,
JUnit XML (`reports/junit.xml`), per-test screenshot/video/trace on failure
(`screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`,
`trace: 'on-first-retry'` — exact modes fixed in config, FR-025), structured
log lines (`src/helpers/logging.ts`). All under gitignored `reports/` /
`test-results/`.

## Relationships

```text
TestEnvironment 1 ─── * PerspectiveProjectConfig   (registry entries reference env ids)
PerspectiveProjectConfig 1 ─── 1 Playwright project (generated in playwright.config.ts)
Role * ─── * PerspectiveProjectConfig               (defaultRole + per-test override; disjoint auth states)
TestRun 1 ─── * TestDataRecord                      (runId embedded in every record id)
TestDataRecord * ─── 1 Cleanup obligation           (executed in fixture teardown)
HealthResult * ─── 1 TestRun                        (global-setup + smoke attachments)
EvidenceArtifact * ─── 1 TestRun                     (reports/, test-results/)
```

## Validation Summary (enforced at startup, before any test body)

1. `QA_ENVIRONMENT` resolves in the registry — else abort.
2. `QA_GATEWAY_URL` exactly matches the registry entry — else abort.
3. Write/destructive suites additionally require `authorizedForWrites &&
   QA_ALLOW_WRITES=true` — else the suite is `blocked-unsafe` (not marked passed).
4. Role credentials present for roles the selected tests use — else config failure naming the missing env var (never its value).
5. DB suites require `QA_DB_ENABLED=true` + complete `QA_DB_*` — else skipped with reason (UI suites unaffected, SC-006).
6. Project landing expectations and selectors must come from spike evidence (research §5) — enforced by review/checklist, recorded in page-object comments.
