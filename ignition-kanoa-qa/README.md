# Ignition–Kanoa Automated QA Framework

End-to-end Playwright + TypeScript tests for this repository's Ignition 8.3
Gateway, Kanoa MES (Perspective), and custom Perspective projects — plus
optional API and read-only SQL Server verification. Spec: `specs/012-ignition-kanoa-qa/`.

This directory is **additive**: it does not modify the application stack. The
only change to existing files is a profile-gated `qa` service in
`docker-compose.yaml` (a plain `podman compose up` / `docker compose up` is unchanged).

> ⚠️ **Safety first.** This harness can create records through the MES UI.
> Write-capable tests run only when the target is a positively authorized,
> disposable test environment (see [Safety model](#safety-model)). Never point
> it at production.

## Architecture

| Layer                 | Location                                                   | Responsibility                                                      |
| --------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------- |
| Config registries     | `config/`                                                  | Environments, Perspective projects, role→secret-var mapping         |
| Gateway clients       | `src/core/ignition/`                                       | Layered health checks, Perspective session handling, per-role login |
| Kanoa extension point | `src/core/kanoa/kanoa-api.ts`                              | Documented, intentionally unimplemented (see below)                 |
| Database              | `src/core/database/`                                       | Read-only, parameterized SQL client + assertions                    |
| Test core             | `src/core/testing/`                                        | Fixtures, safety gate, test-data factories, cleanup registry        |
| Page objects          | `src/pages/{common,kanoa,custom}/`                         | Intent-style UI objects per project                                 |
| Suites                | `tests/{smoke,platform,kanoa,custom,api,database,visual}/` | Independently selectable                                            |
| Scripts               | `scripts/health-check.ts`, `scripts/seed-test-data.ts`     | Standalone probe / guarded seeding                                  |

Key design rules (from `specs/012-ignition-kanoa-qa/research.md`):

- **No invented integrations.** No Kanoa endpoint, `system.kanoa` function,
  Gateway status URL, DOM selector, or DB table is assumed. Each is verified
  against the running stack (spikes) before use; browser-level coverage is
  the default. `kanoa-api.ts` fails loudly until a verified, approved
  Gateway-side contract exists.
- **Vendor resources are read-only.** Tests never modify `kanoaAPP` or any
  vendor-managed resource to make testing easier.
- **Stable locators.** Accessible roles/labels first; generated component IDs
  are never used. Condition-based waits only — no fixed sleeps.

## Installation & local development

Prerequisites: the application stack running (`podman compose up -d` or `docker compose up -d` from the
repo root, or Podman equivalent), Node.js ≥ 22.

```bash
cd ignition-kanoa-qa
cp .env.example .env        # fill QA_* locally — never commit .env
npm ci
npx playwright install chromium
npm run typecheck && npm run lint && npm run format:check
```

Inaugural projects registered in `config/projects.ts`: `kanoaMES`,
`kanoaCustom`, `kanoaTablet` (see [Adding a project](#adding-a-new-perspective-project)).

## Environment configuration

All config comes from environment variables (contract:
`specs/012-ignition-kanoa-qa/contracts/cli-and-config.md`):

| Variable           | Purpose                                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `QA_ENVIRONMENT`   | Registry id (`local-dev` on host, `local-dev-container` in Docker)                                                                       |
| `QA_GATEWAY_URL`   | Must **exactly** match the registry URL                                                                                                  |
| `QA_ALLOW_WRITES`  | `true` + registry flag required for write suites                                                                                         |
| `QA_USER_<ROLE>_*` | One username/password pair per role (ADMIN, SUPERVISOR, OPERATOR, QUALITY, MAINTENANCE, READONLY) — provision users in the Gateway first |
| `QA_DB_*`          | Optional read-only SQL login (`QA_DB_ENABLED=true` to enable)                                                                            |

Authenticated suites **skip with a named reason** when a role's secrets are
absent — they never fail with a bogus credentials error or guess defaults.

## Gateway configuration

- Health verification is layered: base-URL reachability → Perspective client
  HTTP shell (`/data/perspective/client/{project}`, 404 for unknown projects)
  → browser session-ready (authoritative). Any dedicated Ignition status
  endpoint is adopted only after live verification.
- Perspective client URL pattern: `{QA_GATEWAY_URL}/data/perspective/client/{projectName}`.
- Local stack trial licenses expire (~2h for KanoaMES): tests classify
  "Kanoa Ops License Expired" as an **environment** failure, distinct from a
  product assertion failure. Renew/restart the trial in the Gateway UI.

## Quick validation

```bash
npm run health-check        # layered probe, no browser; exit 0/1/2
npm run test:platform       # Gateway health suites
npm run test:smoke          # project-open + auth smoke + safety gate + permissions
npm run test:smoke -- --project=kanoaMES
npm run test:api            # HTTP-level checks (no browser)
npm run test:database       # skips unless QA_DB_ENABLED=true
npm run test:visual         # opt-in, see tests/visual/README.md
```

Reports: HTML at `reports/html/index.html`, JUnit at `reports/junit.xml`,
failure screenshots/traces/videos under `test-results/`.

## Container execution (Podman / Docker)

```bash
# from repo root, with ignition-kanoa-qa/.env set to the container values
# (QA_ENVIRONMENT=local-dev-container, QA_GATEWAY_URL=http://kanoa:8088)
podman compose --profile qa up qa        # Podman (validated locally)
# docker compose --profile qa up qa       # Docker equivalent
```

The `qa` service uses Microsoft's official Playwright image (tag must match
`@playwright/test` in `package-lock.json`), joins only the internal Compose
network, and publishes **no ports**. Host execution against
`http://localhost:8088` remains fully supported.

## Safety model

Write/destructive tests require **all three**: (1) `QA_ENVIRONMENT` names a
registry entry, (2) `QA_GATEWAY_URL` exactly equals its registered URL,
(3) that entry has `authorizedForWrites: true` **and** `QA_ALLOW_WRITES=true`.
Anything else blocks the suite with a `blocked-unsafe` outcome before any
write. Hostnames containing "test" confer **no** authorization. Read-only
suites still require explicit configuration (conditions 1–2). Tests never
manipulate PLC outputs, trigger machine operations, reset production data,
or execute arbitrary Gateway scripts; DB access is read-only by construction.

## Adding a new Perspective project

Proven by the `kanoaTablet` drill (US4) — no `src/core/` changes needed:

1. Spike the running project: client URL answers 200, login flow (if any),
   landing surface literals. Record evidence in comments.
2. Add its entry to `config/projects.ts` (`name`, `kind`, `defaultRole`,
   `authMode`, timeouts; `landingExpectation` only from spike evidence).
   Playwright picks it up automatically as `--project=<name>`.
3. Add an intent-style page object under `src/pages/custom/` if the project
   needs more than the common shell.
4. Add a smoke spec under `tests/custom/` and run
   `npm run test:smoke -- --project=<name>`.

## Adding Kanoa tests

Capability folders exist under `tests/kanoa/` (assets, materials, production,
quality, traceability, inventory, maintenance) with extension-point READMEs.
Pattern (see assets/materials workflows):

1. Spike the flow authenticated (navigation, fields, validation/success
   literals, safe cleanup path if one exists).
2. Extend page objects in `src/pages/kanoa/`; add/extend factories in
   `src/core/testing/test-data.ts` (`QA-<runId>-…` unique ids).
3. Write a `@write` spec: `writeGuard()` first, login as the project role,
   drive the **UI**, assert the business outcome, register cleanup
   (mark-only until a safe UI removal is verified).
4. Never invent Kanoa APIs/tables; never write Kanoa tables directly.

## Creating page objects

Intent methods only (`openAssets()`, `expectAssetVisible()`); tests never see
raw selectors. Locator priority: accessible role + name → label/text →
stable attributes → scoped structure. Comment how each non-trivial locator's
stability was verified against the running app.

## Writing API tests

Use the `apiRequest` fixture (APIRequestContext scoped to `QA_GATEWAY_URL`)
in `tests/api/`. Assert only verified surface behavior (see
`gateway-http.spec.ts`). For Kanoa capabilities without a verified
integration, write browser tests instead — `src/core/kanoa/kanoa-api.ts`
documents why and fails loudly if misused.

## Database verification

Optional and read-only. Provision a least-privilege login in the authorized
test environment (operator-run, e.g. a login granted `db_datareader` on the
`kanoa` database; **never reuse `SA_PASSWORD`**), set `QA_DB_ENABLED=true`
plus `QA_DB_HOST/PORT/NAME/USER/PASSWORD`, then `npm run test:db`. All
queries are parameterized `SELECT`s through `SqlClient`; Kanoa-internal
tables are asserted only after schema verification against the installed
KanoaMES version. Disabled ⇒ suites skip with a reason; UI suites unaffected.

## Authentication & roles

Roles: administrator, supervisor, operator, qualityInspector,
maintenanceTechnician, readonly — each with its own env-supplied identity.
Login goes through the real Perspective surface with a fresh context per test
(`storageState` is adopted only if the spike proves Perspective sessions
survive restore; state is never shared across roles). Negative checks
(`tests/smoke/permissions.spec.ts`) assert denial **and** no state change.

> **Login spike status (2026-12-17):** `kanoaMES`/`kanoaCustom` boot into a
> Guest/**View-Only** in-app session and `kanoaTablet` shows a SIGN IN status
> panel (`div.sign-out-button`) that sits outside the viewport until the
> session-status panel is expanded; clicking it did not surface a login form
> within probe timeouts on the local stack (which also degrades/OOMs under
> repeated sessions). `loginAs` therefore falls back to the established
> session when no form presents. Administrator/Supervisor credentials are
> wired (`QA_USER_ADMIN_*`, `QA_USER_SUPERVISOR_*`) and will be exercised
> once the status-panel → SIGN IN → login-form spike completes; until then
> authenticated *smoke* passes via the established session, but write
> workflows (assets/materials) remain spike-blocked in the Guest session.

## Test data management

Factories produce deterministic shapes with unique `QA-<runId>-w<worker>-…`
ids; per-test cleanup registry runs on pass and fail (idempotent; failures
are annotated, never swallowed). Mark-only cleanup is the current default
for Kanoa records until a safe UI removal path is spike-verified.

## Reporting & diagnostics

HTML + JUnit on every run; screenshots on failure, video retained on failure,
traces on first retry; structured JSON log lines carry `runId` (secrets
redacted). Exit code is the machine contract for CI — 0 pass, non-zero
fail/blocked/config-error (scripts use 1/2/3 as documented in
`contracts/cli-and-config.md`).

## CI/CD integration

`.github/workflows/qa-smoke.yml` (PR), `qa-nightly.yml` (scheduled
non-destructive regression), `qa-manual.yml` (pre-release/post-deploy,
write suites only with explicit authorization). All jobs are **network-gated**:
a preflight requires `vars.QA_GATEWAY_URL` to be reachable from the runner
(self-hosted/same-network or a runner that starts the stack) and otherwise
fails loudly — hosted runners that cannot reach the Gateway will fail the
preflight by design, never silently skip.

## Troubleshooting

| Symptom                                    | Likely cause / action                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `QA_ENVIRONMENT is not set` / URL mismatch | Set both vars per `.env.example`; container uses `local-dev-container` + `http://kanoa:8088`                 |
| Auth suites skipped                        | Provision the Ignition user + set that role's `QA_USER_*` vars; skip reason names them                       |
| `license-expired` classification           | Local Kanoa trial expired — renew/restart via Gateway UI, then rerun                                         |
| `session-lost` / connection errors         | Gateway restarting or websocket dropped; check `podman compose logs kanoa` (or `docker compose logs kanoa`)                                   |
| DB suites skipped                          | `QA_DB_ENABLED=true` + complete `QA_DB_*` with a **read-only** login                                         |
| Docker `qa` image/browser mismatch         | Image tag `mcr.microsoft.com/playwright:v<ver>-noble` must equal `@playwright/test` in `package-lock.json`   |
| Visual diffs everywhere                    | Wrong surface baselined or dynamic values; re-spike, regenerate+approve baselines (`tests/visual/README.md`) |
