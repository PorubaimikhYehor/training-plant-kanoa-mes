# Feature Specification: Ignition-Kanoa Automated QA Framework

**Feature Branch**: `012-ignition-kanoa-qa`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Introduce a comprehensive, reusable end-to-end automated QA framework into the existing repository using Playwright and TypeScript, supporting Kanoa MES on Ignition Perspective, custom Perspective projects, Gateway health, APIs, SQL Server verification, and regression after upgrades — as an addition, not a replacement, with industrial safety restrictions."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Verify Gateway and project availability (Priority: P1)

As a QA engineer or release operator, I can run a smoke check that confirms the
Ignition Gateway is reachable and a configured Perspective project opens, so
that after a Gateway, module, or configuration upgrade I know within minutes
whether the stack is healthy before running deeper tests.

**Why this priority**: Health and project-open verification is the foundation
for every other capability; without it, downstream workflow tests cannot be
trusted or interpreted.

**Independent Test**: With the existing Docker stack running, run only the
smoke/health suite against a configured project and observe a pass/fail result
with diagnostic evidence; no Kanoa workflow, API, or database test is needed.

**Acceptance Scenarios**:

1. **Given** an authorized test environment with a reachable Gateway,
   **When** the smoke/health suite runs for a configured Perspective project,
   **Then** Gateway availability and Perspective project availability are each
   reported as passed within the configured timeouts.
2. **Given** the Gateway is stopped or unreachable, **When** the suite runs,
   **Then** it fails with a clear "Gateway unavailable" outcome and captured
   diagnostics, and does not hang indefinitely.
3. **Given** a Gateway that restarts or drops the Perspective session during a
   run, **When** the session is re-established or the timeout expires,
   **Then** the outcome is reported as a session/connection failure rather
   than a false application assertion failure.

---

### User Story 2 - Prevent unsafe execution (Priority: P1)

As an operator responsible for an industrial MES environment, I can trust that
automated tests will never perform destructive or manufacturing writes against
an environment that has not been positively identified as an authorized test
environment.

**Why this priority**: This is a safety constraint, not a feature preference.
A single misdirected write against production — or a test that triggers real
machine operations — outweighs any test-coverage benefit.

**Independent Test**: Configure destructive/write-capable tests and attempt to
run them against (a) an unidentified environment, (b) a production-designated
environment, and (c) an explicitly authorized test environment; verify (a) and
(b) are blocked before any write is attempted and (c) proceeds.

**Acceptance Scenarios**:

1. **Given** no explicit authorized-test-environment configuration,
   **When** any destructive or write-capable test is selected,
   **Then** the run is blocked with an actionable message and no write occurs.
2. **Given** an environment identified only by a hostname containing "test",
   **When** destructive tests are selected, **Then** they are still blocked
   until positive authorization is configured.
3. **Given** an explicitly authorized test environment, **When** a write-capable
   test runs, **Then** it may proceed only against that environment and only
   through supported application functionality for writes.

---

### User Story 3 - Authenticated role-based project smoke tests (Priority: P2)

As a QA engineer, I can run authenticated smoke tests for each Perspective
project (Kanoa MES and each custom project) using the correct test identity
for the role under test, so that permission behavior and basic navigation are
verified per project and per role.

**Why this priority**: Most MES value and most permission risk sits behind
login; a reusable, per-role authentication mechanism is required before
browser-level workflow coverage can exist.

**Independent Test**: Run the Kanoa smoke test as one role and a custom-project
smoke test as its configured role, then attempt a negative permission check
with a read-only identity; each result is observable independently.

**Acceptance Scenarios**:

1. **Given** valid credentials for a role configured for a project,
   **When** that project's smoke test runs, **Then** the Perspective client
   for that project opens authenticated and reaches its expected landing view.
2. **Given** a role that lacks permission for an action, **When** the action is
   attempted in a test, **Then** the denial is asserted and no state change
   occurs.
3. **Given** two tests using different roles, **When** they run in the same
   execution, **Then** neither reuses the other's authentication state.

---

### User Story 4 - Add a Perspective project without changing the core (Priority: P2)

As a QA engineer adding coverage for a new custom Perspective project on the
same Gateway, I add that project's configuration, page objects, and tests so
that existing projects and shared infrastructure remain untouched.

**Why this priority**: The framework's long-term value depends on repeatable
extension; if each new project requires core surgery, coverage will not grow.

**Independent Test**: Register a new project configuration with its own smoke
test and page object, run only that project's suite, and confirm pre-existing
project suites still pass unchanged.

**Acceptance Scenarios**:

1. **Given** a Perspective project already defined on the Gateway but new to QA,
   **When** its configuration and smoke test are added, **Then** it can be
   selected and run by project without modifying shared framework code.
2. **Given** two projects with different authentication or navigation behavior,
   **When** both suites run, **Then** each uses its own configured behavior.

---

### User Story 5 - Business-workflow coverage for Kanoa MES (Priority: P2)

As a QA engineer, I can express Kanoa MES business workflows — organized by
capability area such as assets, materials, production, quality, traceability,
inventory, and maintenance — as browser-level tests with isolated test data,
so that regressions are caught as broken workflows rather than broken clicks.

**Why this priority**: This is the end goal for Kanoa coverage, but it depends
on Stories 1–3 (health, safety, authentication) and on inspecting the real
application; it must not be faked with invented endpoints or selectors.

**Independent Test**: Run one Kanoa workflow suite (for example, assets) in an
authorized test environment with its own test data and confirm setup, workflow,
and cleanup complete without affecting unrelated suites.

**Acceptance Scenarios**:

1. **Given** an authorized test environment, **When** a Kanoa workflow test
   runs, **Then** it drives the workflow through the browser/application
   functionality and asserts the business outcome, not only element presence.
2. **Given** two unrelated workflow tests running with shared manufacturing
   resources, **When** they execute (including in parallel where permitted),
   **Then** neither corrupts or blocks the other's data.
3. **Given** a test completes or fails, **When** cleanup runs, **Then** test
   data created by that test is removed or marked per the configured cleanup
   policy, and cleanup failures are reported rather than hidden.

---

### User Story 6 - API and database verification (Priority: P3)

As a QA engineer, I can optionally verify backend behavior through API calls
and verify persisted data through read-only database assertions, so that UI
results can be corroborated against actual stored state.

**Why this priority**: Valuable corroboration, but secondary to browser-level
coverage and dependent on verified API/schema details that must not be
invented. Database checks must be optional so UI tests run without them.

**Independent Test**: Enable database verification in an authorized test
environment and run a read-only assertion against data created through the
application UI; then disable it and confirm UI suites still pass.

**Acceptance Scenarios**:

1. **Given** database verification enabled with read-only credentials,
   **When** a test asserts persisted state, **Then** it uses parameterized,
   read-only queries and reports presence/consistency outcomes.
2. **Given** database verification disabled or unavailable, **When** UI suites
   run, **Then** they are unaffected and database tests are skipped with a
   clear reason.
3. **Given** no verified Kanoa API integration exists for a capability,
   **When** coverage is added for it, **Then** browser-level coverage is used
   and the limitation is documented instead of a fabricated endpoint.

---

### User Story 7 - Reporting, diagnostics, and CI/local execution (Priority: P3)

As a release operator, I can run suites locally, in Docker, or in CI and
receive HTML and JUnit reports plus failure screenshots, video where
appropriate, traces, and structured logs, so that failures from upgrades or
nightly runs are diagnosable without reproduction by hand.

**Why this priority**: Essential for operability and regression tracking, but
it wraps Stories 1–6 rather than preceding them; CI wiring additionally
depends on verified runner-to-Gateway network access.

**Independent Test**: Run a deliberately failing smoke test locally and in the
QA container, and confirm a report, screenshot, and trace are produced; then
confirm a passing run produces clean HTML/JUnit reports.

**Acceptance Scenarios**:

1. **Given** a failing test, **When** the run finishes, **Then** HTML and JUnit
   reports exist and include at least one of screenshot/video/trace evidence
   for the failure.
2. **Given** suites for smoke, gateway, Kanoa, custom projects, API, database,
   and visual checks, **When** each is invoked independently, **Then** only
   that suite runs.
3. **Given** a CI environment with verified Gateway network access, **When**
   a pull-request or nightly job runs, **Then** the appropriate suite executes
   with configured retries and publishes its reports; without verified access,
   the job fails clearly rather than silently skipping.

---

### User Story 8 - Optional visual and accessibility checks (Priority: P3)

As a QA engineer, I can optionally run screenshot comparisons and basic
accessibility checks (accessible names/labels, keyboard navigation) for
dashboards and operator screens, so that layout regressions are caught when
desired without making every run depend on pixel stability.

**Why this priority**: Useful regression signal, but inherently flaky-prone
against dynamic Perspective content; it must remain opt-in.

**Independent Test**: Run only the visual suite against a stable view and
confirm a comparison outcome; confirm normal suites pass with visual checks
disabled.

**Acceptance Scenarios**:

1. **Given** an approved baseline screenshot, **When** the visual suite runs,
   **Then** differences beyond the configured threshold are reported with
   side-by-side evidence.
2. **Given** visual checks disabled, **When** functional suites run, **Then**
   no visual comparison is required for a pass.

---

### Edge Cases

- **Gateway down, starting, or restarting mid-run**: health/Perspective checks
  time out cleanly with diagnostics instead of hanging or misreporting an
  application failure.
- **Perspective session expiration or lost websocket**: the framework surfaces
  a session/connection error and, where configured, re-authenticates once
  rather than looping.
- **Kanoa trial license expired**: the application returns errors such as
  "Kanoa Ops License Expired" (observed in this repository's local stack);
  tests must report this distinctly from a product regression so operators
  renew/restart the trial instead of chasing a phantom bug.
- **Dynamic/async Perspective content** (tag-driven values, property updates):
  waits are condition-based with configurable timeouts; fixed sleeps are not
  the synchronization strategy.
- **Missing or invalid credentials / secrets**: runs fail fast with a clear
  configuration message; no credential is ever logged or committed.
- **Parallel tests sharing assets, orders, or materials**: unique test
  identifiers and conservative concurrency for shared-resource workflows
  prevent cross-test corruption; no ordering dependency between unrelated
  tests.
- **Database unavailable or schema differs from expectations**: database
  tests skip/fail with a schema/unavailable reason while UI tests continue.
- **Flaky visual baselines** on dynamic dashboards: visual checks stay opt-in
  with thresholds and baseline-update procedures documented.
- **Unknown environment identity**: any doubt resolves to "not authorized" —
  destructive/write-capable tests are blocked (fail-safe default).

## Requirements *(mandatory)*

### Functional Requirements

**Discovery and integration**

- **FR-001**: The framework MUST be added to the existing repository without
  replacing, restructuring, or modifying existing application behavior,
  services, or volumes unnecessarily, and MUST integrate with the existing
  Docker Compose stack and its conventions.
- **FR-002**: The implementation MUST be grounded in inspected repository facts
  (project structure, Docker/Compose, environment configuration, Ignition
  projects, integrations, CI/CD, existing tooling, and documentation); unknown
  details MUST be recorded as assumptions or extension points, not invented.
- **FR-003**: The framework MUST treat vendor-managed Kanoa resources as
  read-only for testing purposes and MUST NOT modify them to facilitate tests.

**Gateway and Perspective platform**

- **FR-004**: Users MUST be able to check Gateway availability and health
  independently of any Perspective project.
- **FR-005**: Users MUST be able to verify that a configured Perspective
  project is available and can initialize a session, using the client URL
  pattern `/data/perspective/client/{projectName}`.
- **FR-006**: The framework MUST support multiple Perspective projects on the
  same Gateway, with project selection by suite execution.
- **FR-007**: The framework MUST handle Perspective session initialization,
  session expiration, and Gateway-restart/session-loss detection, with
  configurable timeouts.
- **FR-008**: The framework MUST provide a reusable Perspective browser
  automation layer supporting navigation, buttons/actions, forms and
  validation, tables/filtering, dialogs/popups, notifications/toasts, dynamic
  property updates, asynchronous tag-driven values, and session/connection
  error recognition.
- **FR-009**: Locators MUST prefer accessible roles, labels, and stable
  identifiers; fragile CSS and generated component identifiers MUST be avoided
  where a stable alternative exists, and project-specific locators MUST be
  based on the inspected application rather than assumed DOM structure.

**Authentication and roles**

- **FR-010**: The framework MUST support separate test identities for
  Administrator, Supervisor, Operator, Quality Inspector, Maintenance
  Technician, and Read-only roles, supplied via environment variables or CI
  secrets and never committed to the repository.
- **FR-011**: Authentication state MUST NOT be reused across incompatible
  roles, and positive and negative permission checks MUST both be expressible.
- **FR-012**: Projects MUST be able to differ in authentication and navigation
  behavior through per-project configuration.

**Kanoa MES and custom projects**

- **FR-013**: Kanoa MES test architecture MUST be organized by capability —
  assets, materials, production orders/execution, quality, traceability,
  inventory, and maintenance — and MUST support business-workflow assertions,
  not only isolated UI interactions.
- **FR-014**: The framework MUST NOT invent Kanoa API endpoints, scripting
  functions, database tables, or relationships; each such integration MUST be
  verified against the installed Kanoa version and repository documentation
  before use.
- **FR-015**: Where a verified Kanoa API integration is unavailable, coverage
  MUST default to browser-level tests and the limitation MUST be documented;
  any future Gateway-side test integration MUST be restricted, MUST NOT
  expose arbitrary script execution, and MUST follow project governance for
  any new Gateway-side component or method.
- **FR-016**: Each custom Perspective project MUST be addable with its own
  configuration, page objects, suites, test data, and authentication needs,
  reusing shared infrastructure without changes to framework core code.

**API and database verification**

- **FR-017**: API testing infrastructure MUST exist for HTTP-level checks
  separate from browser tests, and MUST be independently runnable.
- **FR-018**: SQL Server verification MUST be optional; UI suites MUST run
  with database access disabled.
- **FR-019**: When enabled, database verification MUST use parameterized
  queries and read-only credentials, MUST support connection health checks,
  data retrieval, transaction/record-existence assertions, and consistency
  checks, and MUST NOT write to Kanoa internal tables — writes MUST go
  through supported application functionality.

**Test data**

- **FR-020**: The framework MUST provide test-data factories/fixtures with
  unique test identifiers, a per-run execution identifier, controlled setup
  and cleanup, and isolation between unrelated tests.
- **FR-021**: Test data MUST be deterministic where possible, MUST cover
  reusable users/roles and representative MES entities (assets, materials,
  production orders), and MUST avoid conflicts under permitted parallelism.

**Safety (industrial environment)**

- **FR-022**: The framework MUST require explicit environment configuration
  and MUST implement a fail-safe that blocks destructive or manufacturing-
  write tests unless the target is positively identified as an authorized
  test environment; hostname substrings alone MUST NOT authorize writes.
- **FR-023**: Tests MUST NOT execute manufacturing writes against production,
  manipulate live PLC outputs, trigger real machine operations, reset
  production data, execute arbitrary Gateway scripts, or use unrestricted
  database write access; destructive operations MUST be confined to the
  explicitly authorized test environment.

**Execution, reporting, and environments**

- **FR-024**: Smoke, Gateway, Kanoa, custom-project, API, database, and
  visual suites MUST each be independently selectable, with convenient
  script entry points for local execution.
- **FR-025**: Runs MUST generate HTML and JUnit reports, failure screenshots,
  videos when appropriate, Playwright traces, and structured logs.
- **FR-026**: Execution MUST be supported locally outside Docker, in a
  dedicated QA container service on the existing Docker network (without
  exposing test-only services publicly or altering existing services
  unnecessarily), and in CI/CD where runner-to-Gateway access is verified —
  covering pull-request smoke, functional regression, nightly, pre-release,
  and post-deployment smoke stages.
- **FR-027**: CI/pre-release execution MUST support appropriate retries and
  conservative concurrency for workflows sharing manufacturing resources.
- **FR-028**: Visual regression and accessibility checks MUST be optional and
  MUST NOT be mandatory for every execution.
- **FR-029**: Comprehensive documentation MUST cover architecture,
  installation, local development, environment configuration, Docker
  execution, Gateway configuration, adding a project, adding Kanoa tests,
  page objects, API tests, database verification, authentication, test data,
  reporting, CI/CD, and troubleshooting, with practical examples.
- **FR-030**: The initial implementation MUST demonstrate the acceptance
  capabilities listed in Success Criteria, providing infrastructure plus a
  documented extension point wherever a capability depends on unavailable
  application details.

### Key Entities *(include if feature involves data)*

- **Test Environment**: A named target (Gateway base URL, database endpoint,
  authorization status). Key attributes: explicit authorized-for-writes flag,
  Gateway address, linked project configurations. An environment is treated
  as unauthorized until positively authorized.
- **Perspective Project Configuration**: Per-project settings: project name,
  client path, landing view expectations, authentication mode/role mapping,
  timeouts, and page-object/locator set. One Gateway hosts many of these.
- **Test User / Role**: A named test identity (Administrator, Supervisor,
  Operator, Quality Inspector, Maintenance Technician, Read-only) sourced
  from secrets, scoped to the roles and projects it may authenticate against.
- **Test Run / Execution**: One invocation of selected suites against one
  environment, identified by a unique execution identifier, producing
  reports and evidence artifacts.
- **Test Data Record**: Data created by a test (asset, material, production
  order, etc.) carrying its unique test identifier and cleanup policy,
  linked to the run/test that created it.
- **Health Result**: The outcome of a Gateway or project-availability check,
  including timing, reason on failure, and detection of restarts/session loss.
- **Evidence Artifact**: Report, screenshot, video, trace, or structured log
  attached to a run/test outcome for diagnosis.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In an authorized test environment, a user can confirm Gateway
  availability and that a configured Perspective project opens in a single
  smoke run completing in under 5 minutes on the local Docker stack.
- **SC-002**: 100% of destructive/write-capable tests are blocked when the
  target environment lacks positive authorization, verified by attempts
  against unidentified, production-designated, and hostname-only-"test"
  environments.
- **SC-003**: At least one Kanoa MES smoke test and one custom Perspective
  project smoke test pass against their respective projects, each under its
  own configured role, with no shared authentication state between roles.
- **SC-004**: A new Perspective project already present on the Gateway can be
  registered (configuration plus smoke test) and run by project selection
  with zero changes to shared framework core code.
- **SC-005**: A deliberately failing test produces HTML and JUnit reports plus
  screenshot/trace evidence retrievable without rerunning the test.
- **SC-006**: Each suite category (smoke, Gateway, Kanoa, custom, API,
  database, visual) can be run independently; disabling database access does
  not reduce UI suite pass rate.
- **SC-007**: The existing application stack starts and behaves as before with
  the QA framework present (existing services and volumes preserved), and QA
  execution works both on the host and from the dedicated QA container.
- **SC-008**: No credentials, tokens, or passwords appear in committed files;
  a reviewer can run all suites using only documented environment variables
  and CI secrets.
- **SC-009**: A reviewer following only the documentation can install the
  framework, configure an environment, and run the smoke suite successfully
  without assistance from the framework author.

## Assumptions

- **Repository facts (verified by discovery on 2026-12-17)**: Ignition 8.3.10
  and KanoaMES 1.15.11 (pinned), SQL Server 2022 (Developer edition, local
  only), application database `kanoa` via connection `kanoaCore`; Docker
  Compose services `db`, `db-init`, `mosquitto`, and `kanoa` (Gateway on
  port 8088 or via the external Traefik proxy hostname); runnable projects
  include `kanoaMES`, `kanoaMobile`, `kanoaTablet`, `kanoaMarquee`, and
  `kanoaCustom`, with `kanoaCustomCore` as the client core and `kanoaAPP`
  vendor-managed ("Do not edit"). Secrets live in the gitignored `.env`.
- **No prior QA/Node/CI baseline**: the repository currently has no Node.js
  project, no Playwright installation, and no CI/CD workflows (`.github`
  contains only a pull-request template). The framework is therefore additive;
  CI integration is new work gated on verified runner-to-Gateway network
  access, assumed initially to be same-network/Docker or self-hosted style
  execution rather than a hosted runner that cannot reach the Gateway.
- **Mandated stack**: the user explicitly requires TypeScript (strict),
  Playwright Test with fixtures and API request contexts, HTML/JUnit
  reporting, ESLint/Prettier per existing conventions (none exist yet for
  Node, so sensible defaults are adopted), and the `mssql` package only where
  database verification is justified. Version pins and the Node version are
  finalized in planning against current stable releases.
- **Separate local directory proposed, adapted in planning**: the user's
  proposed layout (`ignition-kanoa-qa/` with `config/`, `src/`, `tests/`,
  `scripts/`, `reports/`) is a starting point to be adapted to repository
  conventions during planning, not enforced blindly.
- **Application DOM and per-project authentication are inspected, not
  assumed**: actual Perspective DOM structure, login flows, landing views,
  and stable locators for `kanoaMES` and each custom project are verified
  against the running stack during planning/implementation; page objects are
  built from that evidence.
- **Kanoa API/database details are verified, not invented**: no Kanoa
  endpoint, `system.kanoa` function, table, or relationship is used until
  confirmed against the installed 1.15.11 version and repository
  documentation/contracts. Kanoa scripting executes only inside the Gateway
  (Jython 2.7); it is never imported or executed from Node.js. Browser-level
  coverage is the default where no verified integration exists.
- **Gateway-side test integration requires governance approval**: any future
  restricted Gateway-side test endpoint is a new custom component/method and
  therefore needs the explicit prior approval and recording required by the
  project constitution (Kanoa-first principle); it is out of the initial
  browser-first scope unless approved.
- **Authorized test environment definition**: authorization is an explicit,
  positively configured allowlist/flag per environment (values supplied via
  environment/CI configuration, reviewed like other secrets), never inferred
  from hostname substrings. The concrete allowlist values for this deployment
  are supplied by the environment owner during planning/configuration.
- **Database credentials**: a read-only SQL Server login for assertions is
  provisioned by the environment owner in the authorized test environment;
  the framework never uses write-capable credentials for verification and
  never writes Kanoa tables directly.
- **Roles exist or are provisioned in Ignition**: the six test identities map
  to Ignition users/roles provisioned outside this framework (or seeded in
  the authorized test environment); creating production identities is out of
  scope.
- **Visual baselines start empty**: initial visual coverage uses a small set
  of stable views with owner-approved baselines; dynamic dashboards are
  excluded until stability is demonstrated.
- **Scope boundary**: this feature delivers the framework plus inaugural smoke
  and extension-point coverage. Exhaustive Kanoa workflow coverage across all
  capability areas, and any Gateway-side API, are follow-on increments built
  on the delivered architecture.
