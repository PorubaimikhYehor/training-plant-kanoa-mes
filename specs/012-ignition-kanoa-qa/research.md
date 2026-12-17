# Research: Ignition-Kanoa Automated QA Framework

**Feature**: 012-ignition-kanoa-qa | **Date**: 2026-12-17
**Input**: [spec.md](./spec.md) | Applies to: [plan.md](./plan.md)

All open technical-context items from planning are resolved
below. Items that can only be settled against the running Gateway are recorded
as *implementation-time verification tasks* with a safe default — they do not
block design.

## 1. Node.js and TypeScript versions

- **Decision**: Node.js **22 LTS** as the supported baseline
  (`engines.node >=22`), TypeScript strict mode, versions pinned at scaffold
  time in `package-lock.json` (latest stable `@playwright/test` verified
  compatible; npm registry queried 2026-12-17 returned `@playwright/test`
  1.66.0, `mssql` 12.8.8). Local dev host currently runs Node 26 — acceptable,
  since `>=22` is a floor and the Docker image (below) is authoritative.
- **Rationale**: 22 LTS is the widest-compatibility line for Playwright,
  ESLint, and the official Playwright container image. The lockfile, not
  developer machines, is the reproducibility source (Constitution I).
- **Alternatives considered**: Node 24/26 (newer, but Playwright's official
  Docker image and CI images lag current Node); unpinned `latest` installs
  (rejected — violates pinned-version principle).

## 2. Playwright distribution and browser strategy

- **Decision**: `@playwright/test` (pinned), Chromium only for the initial
  suites, browsers installed via `npx playwright install chromium` locally and
  via the official image `mcr.microsoft.com/playwright:v<matching-version>-noble`
  in Docker (image tag MUST equal the npm Playwright version).
- **Rationale**: Perspective is a modern websocket SPA; Chromium covers it and
  keeps CI/container cost low. The official image bundles matching browsers +
  OS dependencies, avoiding "browser binary vs library" drift — the classic
  Playwright-in-Docker failure mode.
- **Alternatives considered**: Firefox/WebKit matrices (no known Perspective
  requirement; add later per-project if a view depends on it); installing
  browsers in a generic `node` image (rejected: fragile glibc/deps).

## 3. Framework layout in this repository

- **Decision**: Adopt the user's proposed top-level `ignition-kanoa-qa/`
  directory (adapted, see plan.md Project Structure) as a self-contained Node
  project: own `package.json`/lockfile, `tsconfig.json`, `playwright.config.ts`,
  ESLint flat config + Prettier, `config/`, `src/`, `tests/`, `scripts/`,
  `reports/` (gitignored output).
- **Rationale**: Completely additive — zero changes to `services/ignition/**`,
  existing Compose services, or volumes (FR-001, Constitution II). A separate
  package avoids coupling application tooling (none exists for Node) to QA.
- **Alternatives considered**: root-level `tests/` + root `package.json`
  (rejected: pollutes the Docker-template repo root and risks colliding with
  future app tooling); separate repository (rejected by user requirement to
  integrate into this repository).

## 4. Gateway health verification (no assumed endpoint)

- **Decision**: Layered health check, authoritative layer last:
  1. HTTP reachability of the configured Gateway base URL within timeout;
  2. HTTP GET of `/data/perspective/client/{projectName}` returning a
     loadable client response (not a connection error);
  3. Browser-level Perspective session initialization (client boots, no
     session/connection error surfaced) — this is the authoritative pass in
     smoke tests.
  Any candidate dedicated status endpoint discovered on the running Gateway
  during implementation (e.g. Ignition status pages) may be added as layer 1b
  only after live verification; it is never assumed in code before that.
- **Rationale**: The spec forbids inventing endpoints (FR-014 spirit applied
  to the Gateway itself). Layers 1–2 fail fast when the Gateway is down
  (User Story 1, scenario 2); layer 3 detects restart/session-loss distinctly
  (scenario 3).
- **Alternatives considered**: Single `fetch` health probe (rejected: a
  Gateway can answer HTTP while Perspective sessions are broken, and license-
  expired Kanoa states only surface in-session).

## 5. Perspective DOM, locators, and waits

- **Decision**: Before writing project page objects, run a **DOM inspection
  spike** against the running stack (`kanoa-dev` via Traefik or
  `localhost:8088`): load each inaugural project (`kanoaMES`, `kanoaCustom`),
  capture traces/screenshots/DOM snapshots, and record stable hooks in the
  page objects. Locator priority: accessible role + name, label/text,
  `data-*`/stable attributes if present, then scoped structural selectors.
  Synchronization exclusively via Playwright auto-waiting locators and
  condition-based `expect.poll`/wait helpers — no fixed sleeps.
  Known dynamic hazards handled by design: tag-driven async values,
  re-rendering views, websocket reconnect banners, and the local stack's
  2-hour Kanoa trial-license expiry (distinct failure classification:
  "environment/license" vs assertion failure, surfaced in logs).
- **Rationale**: FR-009 + spec §6: Perspective component DOM is not assumed
  conventional; generated IDs are brittle across upgrades — exactly the
  regression class this framework must survive.
- **Alternatives considered**: Generic auto-generated locators from recorded
  sessions (`playwright codegen` output committed verbatim — rejected as
  brittle primary strategy; codegen may assist the spike only);
  `data-testid` injection into Kanoa views (rejected: vendor-managed
  `kanoaAPP` is read-only, FR-003).

## 6. Authentication and session reuse

- **Decision**: Default = **per-test login fixture** (fresh browser context,
  login through the real Perspective/Ignition auth flow using the role's
  secrets, then navigate). Playwright `storageState` caching per
  (project × role) is permitted **only if** the implementation spike proves
  Perspective sessions survive storage-state restore on this Gateway version;
  each role keeps its own state file, never shared (FR-011). State files live
  in gitignored `ignition-kanoa-qa/.auth/`.
- **Rationale**: Perspective sessions are server-side websocket sessions; a
  cookie snapshot may not reattach. Login-per-test is slower but always
  correct, and correct beats fast for the inaugural suites. This is the
  standard Playwright auth trade-off resolved in favor of correctness until
  measured otherwise.
- **Alternatives considered**: Global `storageState` for all roles (rejected:
  violates FR-011); direct Ignition identity API calls (rejected until the
  auth profile/flow is inspected — same no-invention rule as §4).

## 7. Safety gate design (authorized test environments)

- **Decision**: Three-condition positive authorization, all required for
  write-capable/destructive tests:
  1. `QA_ENVIRONMENT` names an entry in the committed environment registry
     (`config/environments.ts`);
  2. `QA_GATEWAY_URL` exactly equals that entry's registered URL;
  3. that entry has `authorizedForWrites: true` **and** process env
     `QA_ALLOW_WRITES=true`.
  The guard is enforced in a shared fixture/global-setup assertion that runs
  *before* any test body for suites tagged `@write`/`@destructive`; failure
  aborts with a clear message. Read-only suites (health, smoke navigation,
  DB reads) require only conditions 1–2 (explicit configuration, FR-022).
  Hostname substrings are never consulted.
- **Rationale**: Two independent sources (committed registry + process env)
  must agree; either alone cannot authorize writes, so a stray env var or a
  copy-pasted config cannot aim writes at production. Local dev stack
  (`kanoa-local-dev`, `http://localhost:8088` / Traefik hostname) is the
  inaugural authorized entry.
- **Alternatives considered**: env-var-only flag (rejected: single typo
  authorizes); hostname regex allowlist (explicitly forbidden by spec).

## 8. SQL Server verification

- **Decision**: `mssql` (pinned, §1) behind a small `SqlClient` wrapper:
  connection pool created lazily only when `QA_DB_ENABLED=true`, every query
  parameterized via `request.input(...)`, credentials from `QA_DB_*` env vars
  (read-only login provisioned outside the framework; creation SQL documented
  in README, never auto-executed writes). Pool closed in teardown. No table
  name is hardcoded until verified against the installed KanoaMES 1.15.11
  schema during implementation; the inaugural DB test asserts connectivity +
  a framework-owned probe (e.g. existence of a test-created marker via the
  *application*, verified read-only) rather than Kanoa internals.
- **Rationale**: FR-018/FR-019 + Constitution IV (parameterized, documented,
  schema-verified). Optional-by-default keeps UI suites runnable with no DB
  access (SC-006).
- **Alternatives considered**: `tedious` directly (rejected: `mssql` is the
  mandated, higher-level package); write-capable SA credentials
  (rejected: violates FR-019/read-only requirement — note the existing
  stack's `SA_PASSWORD` is the server admin and must not be reused by QA).

## 9. Docker integration

- **Decision**: Add one profile-gated service `qa` to `docker-compose.yaml`:
  `profiles: ["qa"]` (default `docker compose up` unchanged), official
  Playwright image (§2), joins the `default` network only (**no published
  ports**), depends on `kanoa` service-started, mounts `./ignition-kanoa-qa`
  (and reports back), reads config from `ignition-kanoa-qa/.env` via
  `env_file` with service-name URLs (`http://kanoa:8088`,
  `db:1433`). Host execution against `localhost:8088` remains fully supported.
  Existing services/volumes untouched.
- **Rationale**: Profile gating preserves current behavior exactly (FR-001,
  Constitution I) while providing the documented container path (FR-026);
  service-DNS URLs avoid host-port/Traefik coupling inside the network.
- **Alternatives considered**: Separate `docker-compose.qa.yaml` overlay
  (viable fallback if maintainers prefer zero edits to the base file; the
  `.local/` override precedent in README suggests profile-in-base-file is
  acceptable and more discoverable); publishing a QA port (rejected: test
  services must not be exposed, FR-026).

## 10. CI/CD and parallelism posture

- **Decision**: Add GitHub Actions workflows in implementation phase
  (repo currently has none): PR → smoke only; nightly → full non-destructive
  regression; manual dispatch → pre-release/post-deploy. All jobs are
  **network-gated**: they execute the suite only where the runner can reach
  the Gateway (self-hosted/same-network runner or a Compose-spun stack);
  a preflight health step fails the job loudly when unreachable (never a
  silent skip — User Story 7 scenario 3). Playwright: `retries: 2` in CI,
  `workers` conservative (default 2 locally, 1 for `@write` suites via
  `fullyParallel: false` + serial mode on shared-resource files).
- **Rationale**: Spec §14 forbids assuming hosted-runner reachability; this
  repo's stack is Docker-local, so honest gating beats a permanently red (or
  silently green) hosted workflow.
- **Alternatives considered**: Hosted runner + `localhost` stack (rejected:
  hosted runners cannot reach the developer's Gateway); cloud test grids
  (rejected: introduces external exposure/credentials for an industrial MES).

## 11. Visual regression and accessibility

- **Decision**: Opt-in `tests/visual/` suites using Playwright screenshots
  (`expect(page).toHaveScreenshot`) with committed baselines under
  `*-snapshots/`, configurable `maxDiffPixelRatio` (default conservative,
  e.g. 0.02), full-page captures only on stable views chosen after the §5
  spike. Accessibility smoke = accessible-name assertions via role locators
  + keyboard-focus walk on landing views; no axe dependency initially
  (YAGNI — add only if a requirement demonstrates the gap).
- **Rationale**: FR-028 (never mandatory); Perspective dynamic values make
  naive baselines flaky, so threshold + stability selection matter more than
  coverage breadth.
- **Alternatives considered**: `jest-image-snapshot`/Percy-style services
  (rejected: extra deps/external service for marginal gain over built-in
  comparison).

## 12. Lint/format and test-data conventions

- **Decision**: ESLint flat config (`@eslint/js` + `typescript-eslint` +
  `eslint-plugin-playwright` recommended rules) and Prettier, defaults tuned
  to a 2-space TS style since the repo has no Node conventions. Test data:
  factory functions producing deterministic-shape records with unique IDs
  (`QA-<runId>-<counter>-<slug>`), created through the UI/app functionality;
  cleanup registry per test executed in fixture teardown with failures
  reported as annotations, never swallowed.
- **Rationale**: Constitution V (observable, idempotent operations) applied
  to the harness itself; unique business-key-style IDs make reruns safe and
  make cleanup/query-by-ID possible without touching vendor tables.
- **Alternatives considered**: Faker-heavy random data (rejected: nondeterminism
  harms regression diagnosis; structured-unique beats random here).
