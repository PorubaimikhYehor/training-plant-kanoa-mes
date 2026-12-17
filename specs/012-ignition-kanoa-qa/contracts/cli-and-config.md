# Contract: CLI, Scripts, and Environment Configuration

**Feature**: 012-ignition-kanoa-qa | **Date**: 2026-12-17
**Consumers**: QA engineers, release operators, CI jobs. All commands run from
`ignition-kanoa-qa/` unless stated otherwise.

## 1. Environment variable contract

`.env` (gitignored; template: `ignition-kanoa-qa/.env.example`). No secret
values are ever committed or logged (SC-008).

| Variable | Required | Meaning |
|---|---|---|
| `QA_ENVIRONMENT` | always | Registry id from `config/environments.ts` (e.g. `local-dev`). Unknown ⇒ abort before any test. |
| `QA_GATEWAY_URL` | always | Must exactly equal the registry entry's URL. Inaugural values: `http://localhost:8088` (host) / `http://kanoa:8088` (QA container) / Traefik hostname. |
| `QA_ALLOW_WRITES` | write suites only | Literally `true` **and** registry `authorizedForWrites: true` required; either alone is insufficient (research §7). |
| `QA_USER_<ROLE>_USERNAME` / `QA_USER_<ROLE>_PASSWORD` | roles used by selected tests | One pair per role: `ADMIN`, `SUPERVISOR`, `OPERATOR`, `QUALITY`, `MAINTENANCE`, `READONLY`. Names fixed in `config/users.ts`. |
| `QA_DB_ENABLED` | DB suites | `true` enables SQL verification; anything else ⇒ DB suites skip with reason. |
| `QA_DB_HOST`, `QA_DB_PORT`, `QA_DB_NAME`, `QA_DB_USER`, `QA_DB_PASSWORD` | when DB enabled | **Read-only** login only. Default host `db` (container) / `localhost` (host), port `1433`, name `kanoa`. The stack's `SA_PASSWORD` must never be reused here. |
| `QA_BASE_TIMEOUT_MS` | optional | Global timeout override; per-project timeouts win. |

## 2. npm script contract

| Script | Behavior | Exit codes |
|---|---|---|
| `npm run typecheck` | `tsc --noEmit` (strict). | 0 clean; ≠0 on any type error. |
| `npm run lint` | ESLint over `config/ src/ tests/ scripts/`. | 0 clean; ≠0 on violations. |
| `npm run format:check` | Prettier check. | 0 formatted; ≠0 otherwise. |
| `npm test` | Full selected Playwright run (honors `--project`, paths, tags). | Playwright standard: 0 all passed/skipped-as-configured; 1 failures/blocked-unsafe. |
| `npm run test:smoke` | `tests/smoke/` only (US1). | as above |
| `npm run test:platform` | `tests/platform/` Gateway suites. | as above |
| `npm run test:kanoa` | `tests/kanoa/` suites. | as above |
| `npm run test:custom` | `tests/custom/` suites. | as above |
| `npm run test:api` | `tests/api/` suites (`APIRequestContext` only, no browser). | as above |
| `npm run test:db` | `tests/database/`; skips cleanly when `QA_DB_ENABLED` ≠ `true`. | as above |
| `npm run test:visual` | `tests/visual/` opt-in comparisons. | as above |
| `npm run health-check` | Standalone layered probe (`scripts/health-check.ts`); prints HealthResult lines, no browser required for layers 1–2. | 0 healthy; 1 unreachable/timeout; 2 config error. |
| `npm run seed-test-data` | Creates factory records **through the application**; refuses to run unless write authorization (all 3 conditions) holds. | 0 done; 3 blocked-unsafe. |
| `npm run test:smoke -- --project=kanoaCustom` | Per-Perspective-project selection (Playwright `--project`). | as above |

Convenience rule: every suite category in FR-024 is independently runnable
via its script **or** its path; running one suite must not execute another.

## 3. Registry configuration contract

`config/environments.ts`, `config/projects.ts`, `config/users.ts` are the only
files a project/environment owner edits to onboard a target (SC-004):

- New environment: add registry entry (`id`, `gatewayUrl`,
  `authorizedForWrites`) + set `QA_ENVIRONMENT`/`QA_GATEWAY_URL`. No code changes.
- New Perspective project: add entry (`name`, `defaultRole`, `authMode`,
  `landingExpectation`, timeouts) + page objects + tests. No core changes.
- New role credential: provision the Ignition user + set the role's env vars.
  The six role keys are fixed; adding a seventh role is a config+types change
  in `users.ts` only.

Registry entries must never contain secret values — env var *names* only.

## 4. Output contract

Every run (host, container, CI) produces, under `ignition-kanoa-qa/reports/`:

- HTML report (open `reports/html/index.html`);
- JUnit XML at `reports/junit.xml` (CI-consumable);
- failure evidence in `test-results/`: screenshot + trace (+ video where
  configured) for each failed test (SC-005 — retrievable without rerun);
- structured log lines on stdout / `reports/run-<runId>.log` carrying
  `runId`, environment id, project, suite, and HealthResult reasons.
  Log lines must never contain credential values.

Process exit code is the machine contract: CI keys pass/fail on it, never on
report-parsing.
