# Tasks: Ignition-Kanoa Automated QA Framework

**Input**: Design documents from `/specs/012-ignition-kanoa-qa/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/, quickstart.md

**Tests**: This feature *is* a test framework, so each story's deliverable
specs are its implementation tasks (listed under that story), not separate
TDD test tasks. Cross-checks against quickstart.md scenarios appear in the
Polish phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

Single additive Node project at repository root: `ignition-kanoa-qa/`
(own package; application paths under `services/` are never edited).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create directory skeleton `ignition-kanoa-qa/{config,src/core/{ignition,kanoa,database,testing},src/pages/{common,kanoa,custom},src/helpers,tests/{smoke,platform,kanoa/{assets,materials,production,quality,traceability,inventory,maintenance},custom/{navigation,workflows,integrations},api,database,visual},scripts,reports}` plus `specs/012-ignition-kanoa-qa/` untouched
- [X] T002 Initialize `ignition-kanoa-qa/package.json` with `engines.node >=22`, pinned `@playwright/test` and devDependencies (`typescript`, `eslint`, `typescript-eslint`, `eslint-plugin-playwright`, `prettier`, `@types/node`, `mssql` — versions per research.md §1, locked in `ignition-kanoa-qa/package-lock.json` via `npm install`)
- [X] T003 [P] Create strict `ignition-kanoa-qa/tsconfig.json` (`"strict": true`, `noUncheckedIndexedAccess` recommended, paths for `@config/*` and `@src/*`)
- [X] T004 [P] Create `ignition-kanoa-qa/eslint.config.mjs` (flat config: `@eslint/js` + `typescript-eslint` + `eslint-plugin-playwright` recommended) and Prettier config `ignition-kanoa-qa/.prettierrc`
- [X] T005 [P] Create `ignition-kanoa-qa/.gitignore` (`node_modules/`, `reports/`, `test-results/`, `.auth/`, `.env`) and seed `ignition-kanoa-qa/.env.example` with every variable from contracts/cli-and-config.md §1 (names + comments only, no secret values)
- [X] T006 [P] Add root `.gitignore` entries for `ignition-kanoa-qa/.auth/`, `ignition-kanoa-qa/reports/`, `ignition-kanoa-qa/test-results/` if not already covered by T005 when run from repo root

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Config registries, safety core, Playwright wiring, logging/waits, and test-data identity that MUST exist before ANY user story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T007 Create `ignition-kanoa-qa/config/environments.ts` defining `TestEnvironment` per data-model.md verbatim: "`authorizedForWrites` | boolean | Committed registry flag … Absent/false ⇒ treated as **not authorized** (fail-safe default)" and "`id` | string (registry key) | Required; selected by `QA_ENVIRONMENT`. Unknown id ⇒ **fail fast, no run**"; seed `local-dev` entry for the existing local stack (Gateway `http://localhost:8088`, Traefik hostname documented in comment, `authorizedForWrites: true` for this disposable stack only)
- [X] T008 [P] Create `ignition-kanoa-qa/config/projects.ts` defining `PerspectiveProjectConfig` per data-model.md with derived client path "`{gatewayUrl}/data/perspective/client/{name}`"; seed entries `kanoaMES` (kanoa) and `kanoaCustom` (custom) with `authMode`, `defaultRole`, timeouts, and `landingExpectation` left as spike-filled fields (research.md §5 — filled in T020/T026, never invented here)
- [X] T009 [P] Create `ignition-kanoa-qa/config/users.ts` with the fixed six-role enum verbatim: "`administrator` | `supervisor` | `operator` | `qualityInspector` | `maintenanceTechnician` | `readonly`", each mapping to `QA_USER_<ROLE>_USERNAME`/`QA_USER_<ROLE>_PASSWORD` env var **names only** (no values)
- [X] T010 Create `ignition-kanoa-qa/src/core/testing/safety.ts` implementing the three-condition authorization verbatim from data-model.md: "Effective write permission = `authorizedForWrites && QA_GATEWAY_URL matches && process.env.QA_ALLOW_WRITES === 'true'`. All three required", exporting `resolveEnvironment()` (fail-fast on unknown id / URL mismatch) and `assertWriteAllowed()` throwing a typed blocked-unsafe error; hostname substrings must never be consulted
- [X] T011 [P] Create `ignition-kanoa-qa/src/helpers/logging.ts` structured logger emitting `runId`, environment id, project, suite, and HealthResult reason fields; credential values must never be loggable (redact env-secret-shaped values)
- [X] T012 [P] Create `ignition-kanoa-qa/src/helpers/waiters.ts` condition-based wait helpers (`waitForCondition`, `expectPoll` wrappers) with configurable timeouts; no fixed `sleep` helpers exported
- [X] T013 Create `ignition-kanoa-qa/src/core/testing/test-data.ts` (core part): `TestRun` `runId` generation at global setup and `nextId(kind)` producing ids matching data-model.md verbatim "`QA-<runId>-<counter>-<slug>`" including worker index for parallel uniqueness
- [X] T014 Create `ignition-kanoa-qa/src/core/testing/cleanup.ts`: per-test cleanup registry executed in fixture teardown on pass **and** fail paths, idempotent for already-`cleaned` records, failures surfaced as test annotations (never swallowed, never masking primary failure)
- [X] T015 Create `ignition-kanoa-qa/playwright.config.ts`: `testDir: './tests'`, per-Perspective-project Chromium `projects[]` **generated from `config/projects.ts`** (name = project name), reporters HTML (`reports/html`) + JUnit (`reports/junit.xml`) + `list`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, `trace: 'on-first-retry'`, `retries: CI ? 2 : 0`, `workers` default conservative, `fullyParallel: false` initially
- [X] T016 Create `ignition-kanoa-qa/src/core/testing/fixtures.ts` (foundational skeleton): `test.extend` exposing `environment` (via T010 resolution), `testData` (T013), automatic `cleanup` (T014), and `gatewayClient` placeholder wired in T018; re-export `expect`

**Checkpoint**: Foundation ready — `npm run typecheck && npm run lint` pass in `ignition-kanoa-qa/`; user story implementation can now begin

---

## Phase 3: User Story 1 - Verify Gateway and project availability (Priority: P1) 🎯 MVP

**Goal**: Layered Gateway/Perspective health checks and a smoke spec proving a configured project opens (FR-004, FR-005, FR-007, SC-001)

**Independent Test**: quickstart.md Scenario 2 (`npm run health-check` pass + Gateway-stopped negative check) and Scenario 4 platform/smoke runs against the local stack

### Implementation for User Story 1

- [X] T017 [US1] Create `ignition-kanoa-qa/src/core/ignition/gateway-client.ts` implementing layered checks per research.md §4 (reachability → client-HTTP `GET /data/perspective/client/{projectName}` → classified `HealthResult` with `reason` ∈ `unreachable|timeout|session-lost|license-expired|auth-failed`); candidate dedicated status endpoints only after live verification on the running Gateway, recorded in a comment
- [X] T018 [US1] Create `ignition-kanoa-qa/src/core/ignition/perspective-client.ts` with `openProject()` (derived client URL) and `expectSessionReady()` distinguishing session-expired / connection-lost / license-expired ("Kanoa Ops License Expired") states from assertion failures; wire `gatewayClient` + `perspectivePage` fixtures into `ignition-kanoa-qa/src/core/testing/fixtures.ts` (extends T016)
- [X] T019 [P] [US1] Create `ignition-kanoa-qa/scripts/health-check.ts` standalone probe printing per-layer/per-project HealthResult lines with exit codes per contracts/cli-and-config.md §2 (0 healthy, 1 unreachable/timeout, 2 config error); register `health-check` npm script in `ignition-kanoa-qa/package.json`
- [X] T020 [US1] Run DOM/session spike against running stack for `kanoaMES` and `kanoaCustom` (headed/trace capture), then fill `landingExpectation`, `authMode`, and timeout fields in `ignition-kanoa-qa/config/projects.ts` from observed evidence only, noting evidence source per field (research.md §5)
- [X] T021 [P] [US1] Create `ignition-kanoa-qa/src/pages/common/perspective-shell.ts` minimal shell page object (session-ready wait, session/connection-error recognition) using only T020 spike-verified locators, locator priority role/label/stable-attr per FR-009
- [X] T022 [US1] Create `ignition-kanoa-qa/tests/platform/gateway-health.spec.ts` (clean start/stop concepts without stopping shared stack in CI: unreachable-URL negative case via bogus configured URL override in-test) and `ignition-kanoa-qa/tests/smoke/project-open.spec.ts` asserting Gateway availability + Perspective session-ready for the selected project (covers US1 scenarios 1–3)

**Checkpoint**: US1 fully functional independently — health-check + smoke/platform green on local stack; this is the MVP

---

## Phase 4: User Story 2 - Prevent unsafe execution (Priority: P1)

**Goal**: Fail-safe gate wired into fixtures/global setup so destructive/write tests are blocked before any write outside a positively authorized test environment (FR-022, FR-023, SC-002)

**Independent Test**: quickstart.md Scenario 3 — (a) unconfigured and (b) hostname-only attempts blocked (exit 3 / blocked-unsafe, no writes), (c) fully authorized local-dev proceeds

### Implementation for User Story 2

- [X] T023 [US2] Wire `assertWriteAllowed()` (T010) into `ignition-kanoa-qa/src/core/testing/fixtures.ts` as a `writeGuard` fixture invoked by suites tagged `@write`/`@destructive`, and into global setup in `ignition-kanoa-qa/playwright.config.ts` so blocked runs report outcome `blocked-unsafe` per data-model.md ("`blocked-unsafe` = safety gate refused write suites") with non-zero exit
- [X] T024 [P] [US2] Create `ignition-kanoa-qa/tests/smoke/safety-gate.spec.ts` with a `@write`-tagged probe test asserting (i) blocked with actionable message when `QA_ALLOW_WRITES` unset, (ii) blocked when only hostname suggests test, (iii) allowed only when all three conditions hold — the probe performs no manufacturing write in any branch
- [X] T025 [US2] Create `ignition-kanoa-qa/scripts/seed-test-data.ts` stub that refuses to run (exit 3, message naming the missing condition) unless write authorization holds, with real seeding implemented later via T033 factories; document the guard in `ignition-kanoa-qa/scripts/seed-test-data.ts` header comment

**Checkpoint**: US2 independently verifiable via T024 scenarios; read-only suites (US1) unaffected

---

## Phase 5: User Story 3 - Authenticated role-based project smoke tests (Priority: P2)

**Goal**: Per-role login fixtures (no cross-role state reuse), Kanoa + custom smoke specs, and one negative-permission check (FR-010–FR-012, SC-003)

**Independent Test**: quickstart.md Scenario 4 — `test:smoke` for `kanoaMES` and `kanoaCustom` each under its configured role, plus the read-only denial assertion; switching roles yields independent sessions

### Implementation for User Story 3

- [X] T026 [US3] Extend the T020 spike for auth: record the actual Ignition/Perspective login flow per inaugural project (fields, submit behavior, error literals, post-login landing) in comments in `ignition-kanoa-qa/config/projects.ts` and `ignition-kanoa-qa/src/pages/common/login.ts`; run the `storageState` viability spike (research.md §6) and record the outcome (adopt per-(project×role) state files under gitignored `.auth/` **only if** sessions survive restore, otherwise per-test login remains default)
- [X] T027 [US3] Create `ignition-kanoa-qa/src/core/ignition/session-manager.ts` implementing `login(page, project, role)` per contracts/fixtures.md §2 (secrets from T009 env names, missing secret ⇒ config error naming the variable, never the value) and the `loginAs(role)` fixture in `ignition-kanoa-qa/src/core/testing/fixtures.ts` (fresh context per test by default; at-most-one re-auth per `perspectivePage`)
- [X] T028 [P] [US3] Create `ignition-kanoa-qa/src/pages/common/login.ts` login page object from T026 evidence (role/label locators first per FR-009)
- [X] T029 [US3] Create authenticated smoke specs `ignition-kanoa-qa/tests/smoke/kanoa-smoke.spec.ts` and `ignition-kanoa-qa/tests/custom/navigation/project-smoke.spec.ts` asserting post-login landing expectation per project under its `defaultRole`
- [X] T030 [US3] Add negative-permission spec `ignition-kanoa-qa/tests/smoke/permissions.spec.ts`: `loginAs('readonly')` (or the lowest-privilege role the spike proves suitable) attempts a write-capable action and asserts denial **and** no state change (verify via `testData` registry and, when enabled, T038 read-only DB check)

**Checkpoint**: US3 green per role/project; no `.auth` file (if any) is shared between roles and `.env`/`.auth/` remain gitignored

---

## Phase 6: User Story 4 - Add a Perspective project without changing the core (Priority: P2)

**Goal**: Prove registry-driven onboarding: a further existing runnable project (`kanoaTablet`) added by config + page object + smoke spec only (FR-016, SC-004)

**Independent Test**: quickstart.md Scenario 8 — new project green via `--project=kanoaTablet`, prior projects still green, `git diff` shows zero changes under `ignition-kanoa-qa/src/core/`

### Implementation for User Story 4

- [X] T031 [US4] Add `kanoaTablet` entry to `ignition-kanoa-qa/config/projects.ts` following the T020/T026 spike pattern (observed `authMode`, `defaultRole`, landing expectation, timeouts) — config-only onboarding, no `src/core/` edits
- [X] T032 [P] [US4] Create `ignition-kanoa-qa/src/pages/custom/kanoa-tablet.ts` page object from spike-captured DOM evidence (extend the `custom/<project>/` page-object convention from contracts/fixtures.md §4)
- [X] T033 [P] [US4] Create `ignition-kanoa-qa/tests/custom/navigation/kanoa-tablet-smoke.spec.ts` reusing common fixtures/page objects, selectable via `--project=kanoaTablet`

**Checkpoint**: US4 proven; onboarding steps are now documented from a real example in T059 README

---

## Phase 7: User Story 5 - Business-workflow coverage for Kanoa MES (Priority: P2)

**Goal**: Test-data factories with cleanup + inaugural Kanoa workflow suites organized by capability, browser-level only, no invented Kanoa APIs/tables (FR-013, FR-014, FR-020, FR-021)

**Independent Test**: Run the assets workflow suite in the authorized local-dev environment — setup, business-outcome assertion, and cleanup complete; an unrelated suite run immediately after is unaffected

### Implementation for User Story 5

- [X] T034 [US5] Extend `ignition-kanoa-qa/src/core/testing/test-data.ts` with factories `asset()`, `material()`, `productionOrder()` returning deterministic-shape records with `QA-<runId>-…` ids (data-model.md: "`id` | string | `QA-<runId>-<counter>-<slug>`; unique across parallel workers"), each validating required fields before any UI write and registering cleanup via T014; complete `scripts/seed-test-data.ts` (T025) to use factories **through the application UI only** under the safety gate
- [X] T035 [US5] Spike Kanoa asset/material flows on the running stack (navigation paths, form fields, validation messages, success indicators, safe removal path if any) and record evidence in `ignition-kanoa-qa/src/pages/kanoa/assets.ts` / `materials.ts` headers; where no safe supported removal exists set cleanup `strategy: 'mark-only'` verbatim per data-model.md ("`none-verified` is explicit documentation where no safe supported removal exists") — never direct table deletes
- [X] T036 [P] [US5] Create Kanoa page objects `ignition-kanoa-qa/src/pages/kanoa/assets.ts` and `ignition-kanoa-qa/src/pages/kanoa/materials.ts` exposing intent methods only (contracts/fixtures.md §4), built solely from T035 evidence (FR-009)
- [X] T037 [US5] Create workflow specs `ignition-kanoa-qa/tests/kanoa/assets/assets-workflow.spec.ts` and `ignition-kanoa-qa/tests/kanoa/materials/materials-workflow.spec.ts` (`@write`-tagged, serial mode, business-outcome assertions + cleanup verification)
- [X] T038 [P] [US5] Add capability extension-point docs `ignition-kanoa-qa/tests/kanoa/{production,quality,traceability,inventory,maintenance}/README.md` (one per directory, may be a single write producing all five files sequentially if parallel creation conflicts) stating required spike evidence and page-object/factory steps before any spec is added — empty suites are not shipped

**Checkpoint**: US5 assets/materials workflows green with cleanup evidence in reports; remaining capability dirs await their spikes

---

## Phase 8: User Story 6 - API and database verification (Priority: P3)

**Goal**: Independently runnable APIRequestContext suites (no invented endpoints) and optional read-only SQL verification, off by default (FR-017–FR-019, SC-006)

**Independent Test**: quickstart.md Scenario 6 — DB disabled ⇒ clean skip with smoke unaffected; DB enabled with read-only login ⇒ connectivity + read-only assertions pass

### Implementation for User Story 6

- [X] T039 [US6] Wire `apiRequest` fixture (Playwright `APIRequestContext` scoped to `QA_GATEWAY_URL`) in `ignition-kanoa-qa/src/core/testing/fixtures.ts` and create `ignition-kanoa-qa/tests/api/gateway-http.spec.ts` asserting only verified HTTP behaviors from T017 layers (Gateway reachability, Perspective client HTTP availability) — no Kanoa endpoint is called
- [X] T040 [P] [US6] Create `ignition-kanoa-qa/src/core/kanoa/kanoa-api.ts` as documented extension point per contracts/fixtures.md §2: typed surface + factory throwing `UnsupportedOperationError` directing authors to browser coverage, with header comment citing FR-015 and Constitution Principle VI approval requirement for any Gateway-side helper (no implementation, no invented `system.kanoa` mapping)
- [X] T041 [US6] Create `ignition-kanoa-qa/src/core/database/sql-client.ts` (`mssql` wrapper): lazy pool only when `QA_DB_ENABLED=true`, all queries via `request.input(...)` parameterization, statement-type guard rejecting non-`SELECT` (contracts/fixtures.md §3), `healthCheck()`/`query()`/`recordExists()`/`close()` per contract; credentials exclusively from `QA_DB_*` env vars (read-only login; never the stack `SA_PASSWORD`)
- [X] T042 [P] [US6] Create `ignition-kanoa-qa/src/core/database/assertions.ts` with `expectRecordExists` / consistency helpers built on T041, accepting only schema-verified identifiers (constants added only after inspection of the installed KanoaMES 1.15.11 database, per research.md §8 — inaugural use is a framework/application-created marker verified read-only, not Kanoa internals)
- [X] T043 [US6] Create `ignition-kanoa-qa/tests/database/sql-verification.spec.ts`: skips with explicit reason when `QA_DB_ENABLED` ≠ `true` or config incomplete; when enabled asserts connection health + one read-only record-existence check tied to data created through the application in T037
- [X] T044 [P] [US6] Document read-only login provisioning (operator-run SQL creating a `qa_readonly` login granted `db_datareader` on `kanoa`, least-privilege notes, rotation) in `ignition-kanoa-qa/README.md` database section — the framework itself never executes provisioning or any write SQL

**Checkpoint**: US6 green in both modes (enabled/disabled); `grep -R "SA_PASSWORD" ignition-kanoa-qa/src ignition-kanoa-qa/tests` returns nothing

---

## Phase 9: User Story 7 - Reporting, diagnostics, and CI/local execution (Priority: P3)

**Goal**: Dedicated QA container service, network-gated GitHub Actions, and script entry points completing the execution contract (FR-024–FR-027, SC-005, SC-007)

**Independent Test**: quickstart.md Scenario 5 (failure evidence) and Scenario 7 (containerized smoke; plain `docker compose up` unchanged)

### Implementation for User Story 7

- [X] T045 [US7] Add profile-gated `qa` service to `docker-compose.yaml` per research.md §9: `profiles: ["qa"]`, image `mcr.microsoft.com/playwright:v<version-matching-package-lock>-noble`, `default` network only, **no published ports**, depends on `kanoa` service-started, mounts `./ignition-kanoa-qa:/work/ignition-kanoa-qa`, `env_file: ./ignition-kanoa-qa/.env`, default command runs the smoke suite against `http://kanoa:8088`; existing services/volumes byte-untouched
- [X] T046 [P] [US7] Complete suite npm scripts in `ignition-kanoa-qa/package.json` per contracts/cli-and-config.md §2 verbatim (`test`, `test:smoke`, `test:platform`, `test:kanoa`, `test:custom`, `test:api`, `test:db`, `test:visual`, `health-check`, `seed-test-data`, `typecheck`, `lint`, `format:check`), each independently runnable
- [X] T047 [P] [US7] Create network-gated workflows `.github/workflows/qa-smoke.yml` (PR: smoke), `.github/workflows/qa-nightly.yml` (scheduled: non-destructive regression), `.github/workflows/qa-manual.yml` (`workflow_dispatch`: pre-release/post-deploy) per research.md §10 — each starts with a Gateway reachability preflight that **fails loudly** when unreachable (never silent-skip), uses pinned Playwright version, `retries: 2`, uploads `reports/` artifacts incl. `junit.xml`
- [X] T048 [US7] Verify failure-evidence behavior end-to-end locally and in the `qa` container with a deliberately failing spec per quickstart.md Scenario 5; adjust `playwright.config.ts` (T015) modes if screenshot/trace is missing, and record the outcome in `ignition-kanoa-qa/README.md` reporting section

**Checkpoint**: US7 proven on host + container + (where runner network allows) CI; default compose stack behavior unchanged

---

## Phase 10: User Story 8 - Optional visual and accessibility checks (Priority: P3)

**Goal**: Opt-in screenshot comparisons on spike-stable views + accessible-name/keyboard smoke, never required for functional passes (FR-028)

**Independent Test**: `npm run test:visual` produces comparison outcomes on chosen stable views; full functional runs pass with visual suite unselected

### Implementation for User Story 8

- [X] T049 [US8] From T020 spike evidence pick ≤2 stable views per inaugural project (exclude dynamic dashboards) and create `ignition-kanoa-qa/tests/visual/project-visual.spec.ts` using `expect(page).toHaveScreenshot()` with `maxDiffPixelRatio` from config (default 0.02, research.md §11), baselines committed under `ignition-kanoa-qa/tests/visual/*-snapshots/`
- [X] T050 [P] [US8] Create `ignition-kanoa-qa/tests/visual/accessibility-smoke.spec.ts`: accessible role+name assertions on landing views (via the same stable locators as page objects) and a keyboard-focus walk of the primary navigation/login surfaces; no new dependency (no axe) unless a documented gap emerges
- [X] T051 [P] [US8] Document baseline creation/update/approval procedure (who approves, how to regenerate with `--update-snapshots`, threshold tuning) in `ignition-kanoa-qa/tests/visual/README.md`

**Checkpoint**: US8 runnable opt-in; functional suites demonstrably unaffected when it is not selected

---

## Phase 11: Polish & Cross-Cutting Concerns

**Purpose**: Documentation completeness, full validation, and repository-preservation proof

- [X] T052 [P] Write `ignition-kanoa-qa/README.md` (architecture, installation, local dev, environment configuration, Docker execution, Gateway configuration, adding a project per T031–T033 example, adding Kanoa tests per T034–T038, page objects per contracts/fixtures.md §4, API tests per T039/T040, database verification per T041–T044, authentication per T026/T027, test data per T034, reporting per T048, CI/CD per T047, troubleshooting incl. trial-license-expired classification) — satisfies FR-029
- [X] T053 [P] Add a short "Automated QA" section to root `README.md` pointing to `ignition-kanoa-qa/README.md`, the `qa` profile service, and the safety-gate rule; update root `.env.example` only if a new **root-stack** variable was introduced (otherwise state none needed in the section)
- [ ] T054 Run full quickstart.md validation (Scenarios 1–8) against the local stack, capturing commands/outputs; fix defects found, prioritizing safety-gate (Scenario 3) and evidence (Scenario 5) criteria
- [X] T055 [P] Secret-safety sweep: `grep -RInE "(password|passwd|secret|token)" ignition-kanoa-qa/config ignition-kanoa-qa/src ignition-kanoa-qa/tests` and `git status` review confirming `.env`, `.auth/`, `reports/`, `test-results/`, `node_modules/` are untracked; confirm SC-008
- [X] T056 [P] Repository-preservation proof: `git diff --stat` shows no changes under `services/ignition/` and no existing Compose service/volume alterations beyond the additive `qa` profile; start stock stack (`docker compose up -d`, no profile) and confirm original four services behave as before (SC-007)
- [X] T057 Final gate in `ignition-kanoa-qa/`: `npm run typecheck && npm run lint && npm run format:check && npm run test:smoke && npm run test:platform` all exit 0 on the authorized local stack; record results in PR description Testing section per Constitution Principle V

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - US1 before US3/US5 (Perspective client/fixtures); US2 safety wiring before any `@write` spec in US5; US3 auth before US4/US5 authenticated specs
  - Otherwise stories proceed in priority order P1 → P2 → P3, or in parallel within the dependency limits below
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories — **MVP**
- **User Story 2 (P1)**: Core in Foundational (T010); enforcement wiring (T023–T025) after Phase 2, independently testable; must complete before US5 write specs run
- **User Story 3 (P2)**: Depends on US1 (`perspectivePage` fixture, T018) for authenticated specs
- **User Story 4 (P2)**: Depends on US3 patterns (spike + login) but its deliverable (registry-only onboarding) is independently testable
- **User Story 5 (P2)**: Depends on US1 + US2 (guard) + US3 (login); factories (T034) consumed by T025 seed script completion
- **User Story 6 (P3)**: Depends on Foundational; T043's record check ties to T037 data when available, otherwise skips with reason — still independently runnable
- **User Story 7 (P3)**: Depends on US1–US3 suites existing to containerize/CI; config (reporters) already set in T015
- **User Story 8 (P3)**: Depends on US1 spike (T020) for stable-view selection; fully opt-in thereafter

### Within Each User Story

- Spike/evidence tasks before page objects; page objects before specs
- Core clients before fixtures that expose them; fixtures before specs
- Story complete before moving to next priority (unless parallel staffing per below)

### Parallel Opportunities

- Phase 1: T003–T006 all [P]
- Phase 2: T008/T009, T011/T012, T007→T010 chain independent of T012–T016 mostly; T015 config can proceed once T008 exists
- US1: T019, T021 [P] alongside T017/T018 (different files)
- US6: T040, T042, T044 [P] alongside T039/T041
- US7: T046, T047 [P] alongside T045
- US8: T050, T051 [P] alongside T049
- Polish: T052, T053, T055, T056 [P]
- Different user stories can be staffed in parallel only within the dependency limits above (e.g., US6 API/DB scaffolding ∥ US5 workflows, once Phase 2 completes)

---

## Parallel Example: User Story 1

```bash
# Launch together (different files, no shared edits):
Task: "scripts/health-check.ts standalone probe (T019)"
Task: "src/pages/common/perspective-shell.ts from spike evidence (T021)"
# Sequential spine: T017 gateway-client -> T018 perspective-client+fixtures -> T020 spike fills config -> T022 specs
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: quickstart Scenarios 1, 2, 4 (platform/smoke)
5. Deploy/demo if ready — Gateway health + project-open smoke delivers immediate upgrade-regression value

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add US1 → Test independently → MVP
3. Add US2 → Safety gate proven before any write exists
4. Add US3 → Authenticated per-role smoke for Kanoa + custom
5. Add US4 → Registry-onboarding proven by `kanoaTablet` drill
6. Add US5 → Kanoa asset/material workflows with cleanup (remaining capabilities via documented spikes)
7. Add US6 → Optional API/DB corroboration
8. Add US7 → Container + network-gated CI execution
9. Add US8 → Opt-in visual/a11y
10. Polish → FR-029 documentation complete, full quickstart + preservation proof

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together (safety core T010 first)
2. Once Foundational is done:
   - Developer A: US1 → US3 (platform + auth spine)
   - Developer B: US2 enforcement → US5 (safety + Kanoa workflows)
   - Developer C: US6 scaffolding (API/DB) → US7 (Docker/CI)
3. US4 drill and US8 visual follow from whoever finishes their spine; stories integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Spike-evidence rule (research.md §5): no locator, landing expectation, endpoint, or table is coded before live verification — tasks T020/T026/T035/T042 enforce this per story
- Commit after each task or logical group; stop at any checkpoint to validate the story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- Constitution guardrails embedded above: no `services/ignition/` edits (T056 proof), no Gateway-side code without Principle VI approval (T040), read-only parameterized SQL only (T041), secrets never committed (T055)
