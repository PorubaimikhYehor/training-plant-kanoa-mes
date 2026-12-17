# Implementation Plan: Ignition-Kanoa Automated QA Framework

**Branch**: `012-ignition-kanoa-qa` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/home/yehor/Projects/kanoa/training-plant-kanoa-mes/specs/012-ignition-kanoa-qa/spec.md`

## Summary

Add a self-contained Playwright + TypeScript QA framework at
`ignition-kanoa-qa/` in this repository, leaving the existing Ignition/Kanoa
Docker stack untouched except for one profile-gated `qa` Compose service.
The framework provides: layered Gateway/Perspective health checks, a reusable
Perspective browser-automation layer with per-project page objects, per-role
authentication fixtures, a fail-safe authorized-test-environment gate that
blocks destructive/write tests by default, isolated test-data factories with
cleanup, independently selectable suites (smoke, platform/gateway, Kanoa,
custom, API, database, visual), HTML/JUnit reporting with
screenshot/video/trace evidence, optional read-only SQL Server verification
via `mssql`, Docker and GitHub Actions execution paths, and full documentation.
No Kanoa API endpoint, Gateway status endpoint, DOM selector, auth flow, or
database table is assumed — each is verified against the running
Ignition 8.3.10 / KanoaMES 1.15.11 stack during implementation (see
[research.md](./research.md) §§4–6, 8); browser-level coverage is the default
where no verified integration exists.

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 22 LTS baseline
(`engines.node >=22`); exact versions pinned in `package-lock.json` at scaffold
time (registry-verified 2026-12-17: `@playwright/test` 1.66.0, `mssql` 12.8.8).
Ignition-side code: none in initial scope (Jython 2.7 untouched).

**Primary Dependencies**: `@playwright/test` (pinned; Chromium), `mssql`
(only for optional DB verification). Dev tooling: `typescript`, `eslint`
(flat config) + `typescript-eslint` + `eslint-plugin-playwright`, `prettier`,
`@types/node`, `dotenv` (or Playwright `--env` handling — decided at scaffold;
one mechanism only). No other runtime dependencies.

**Storage**: No framework database. Reports/evidence under
`ignition-kanoa-qa/reports/` (gitignored); auth state under
`ignition-kanoa-qa/.auth/` (gitignored, only if the storageState spike in
research §6 passes). System under test storage: existing SQL Server 2022
`kanoa` database via `kanoaCore`, accessed read-only when DB tests enabled.

**Testing**: The framework *is* the test system — Playwright Test. Suites:
smoke, platform (Gateway), kanoa (assets/materials/production/quality/
traceability/inventory/maintenance), custom, api, database, visual.
Framework self-verification: `tsc --noEmit`, ESLint, and the smoke suite
against the running stack (quickstart.md).

**Target Platform**: Linux (host) and Docker/Podman containers on the existing
Compose `default` network; GitHub Actions runners with verified Gateway
network access (same-network/self-hosted or Compose-spun stack).

**Project Type**: Standalone Node test-automation project (`ignition-kanoa-qa/`)
added to an Ignition/Docker application repository; not a library, not a service.

**Performance Goals**: Smoke suite (Gateway health + one Perspective project
open per configured project) completes in <5 minutes on the local stack
(SC-001). Health probes fail fast within configured timeouts (default probe
timeout 30s, Perspective boot expectation 60s — tunable per project).

**Constraints**: Drives only the explicitly configured environment; destructive
tests blocked unless the three-condition authorization (research §7) holds;
default stack (`docker compose up`) behaviorally unchanged by the QA service
(profile-gated); no published ports for QA; no secrets committed
(`.auth/`, `.env`, `reports/` gitignored); no edits to `services/ignition/**`
or vendor `kanoaAPP`; conservative parallelism (`fullyParallel: false`
initially, serial `@write` files).

**Scale/Scope**: One Gateway, inaugural projects `kanoaMES` + `kanoaCustom`
(registry extensible to `kanoaMobile`, `kanoaTablet`, `kanoaMarquee` and new
custom projects without core changes); 6 test roles; ~8 suite categories with
smoke-level inaugural coverage per category and documented extension points
for deep Kanoa workflows, verified API integrations, and schema-verified DB
assertions.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Repository constitution: `.specify/memory/constitution.md` v1.2.0.

| Principle | Assessment | Evidence |
|-----------|------------|----------|
| I. Version-Controlled Gateway State | **PASS** | Framework versioned in-repo; all deps pinned + lockfile committed; `.env`, `.auth/`, `reports/` gitignored; existing pinned images/modules untouched; new `qa` service profile-gated. |
| II. Respect Ignition Project Boundaries | **PASS** | Zero edits under `services/ignition/`; vendor `kanoaAPP` untouched; no WebDev resources added or altered in initial scope. |
| III. Jython 2.7 / Ignition API Compatibility | **PASS (N/A with guardrail)** | Node framework never executes Gateway Python; `system.kanoa.*` is never imported from Node (research §5/ruled out in spec FR-015). Any future Gateway-side helper would be Jython 2.7 in `kanoaCustomCore` per Principle II. |
| IV. API-First, Idempotent Data Operations | **PASS** | Writes only through supported application UI functionality; test data uses unique business-key-style IDs (`QA-<runId>-…`) making setup/cleanup idempotent; DB access parameterized + read-only + schema-verified (Constitution's direct-SQL conditions). |
| V. Verifiable, Observable Changes | **PASS** | The deliverable is the verification harness: structured logging via named logger equivalents (Playwright reporters/annotations), HTML/JUnit reports, traces/screenshots; quickstart.md defines exact verification commands and expected results. |
| VI. Kanoa-First (no custom components/methods) | **PASS** | Initial scope adds **no** Gateway-side component or method — browser-level tests use native Perspective views as-is. The `kanoa-api.ts` extension point is documentation-only until explicit Principle VI approval is recorded; no approval is presumed. |

**Gate result**: PASS — no violations; Complexity Tracking not required.

**Post-design re-check (after Phase 1)**: PASS, unchanged. Design artifacts
([research.md](./research.md), [data-model.md](./data-model.md),
[contracts/](./contracts/), [quickstart.md](./quickstart.md)) introduce no
Gateway-side code, no vendor-resource edits, and no write-capable DB surface;
the safety gate (research §7), Principle VI extension-point posture
(fixtures §2), and profile-gated Docker service (research §9) all hold as
designed above.
Technology constraints also satisfied: secrets via gitignored `.env`, DB name
`kanoa` unchanged, destructive ops confined to the authorized-test-environment
gate (stricter than the constitution's "explicit intent" rule).

## Project Structure

### Documentation (this feature)

```text
specs/012-ignition-kanoa-qa/
├── spec.md              # Feature specification
├── plan.md              # This file
├── research.md          # Phase 0 decisions (all clarifications resolved)
├── data-model.md        # Phase 1 entity model
├── quickstart.md        # Phase 1 validation guide
├── contracts/           # Phase 1 interface contracts
│   ├── cli-and-config.md
│   └── fixtures.md
└── tasks.md             # Phase 2 output (NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
ignition-kanoa-qa/                 # NEW self-contained Node project (additive)
├── package.json                   # pinned deps, engines.node >=22, suite scripts
├── package-lock.json
├── tsconfig.json                  # strict
├── playwright.config.ts           # reporters, retries, workers, per-project projects[]
├── eslint.config.mjs              # flat config
├── .prettierrc / prettier config
├── .env.example                   # QA_* + QA_DB_* variables (no real secrets)
├── .gitignore                     # node_modules/, reports/, .auth/, .env, test-results/
├── README.md                      # full documentation (FR-029)
├── config/
│   ├── environments.ts            # environment registry + write authorization flags
│   ├── projects.ts                # Perspective project registry (kanoaMES, kanoaCustom, …)
│   └── users.ts                   # role → env-var mapping (no secret values)
├── src/
│   ├── core/
│   │   ├── ignition/
│   │   │   ├── gateway-client.ts  # layered health checks (research §4)
│   │   │   ├── perspective-client.ts  # session open/expire/restart handling
│   │   │   └── session-manager.ts # per-role login / optional storageState
│   │   ├── kanoa/
│   │   │   └── kanoa-api.ts       # typed extension point (approval-gated, research/spec FR-015)
│   │   ├── database/
│   │   │   ├── sql-client.ts      # mssql wrapper, parameterized, read-only
│   │   │   └── assertions.ts      # record-existence / consistency helpers
│   │   └── testing/
│   │       ├── fixtures.ts        # test.extend: safety gate, roles, testData, cleanup
│   │       ├── safety.ts          # three-condition authorization assertion (§7)
│   │       ├── test-data.ts       # factories + unique-id generation
│   │       └── cleanup.ts         # teardown registry, failure reporting
│   ├── pages/
│   │   ├── common/                # Perspective shell/login/error page objects
│   │   ├── kanoa/                 # Kanoa MES page objects (post-spike locators)
│   │   └── custom/                # per-custom-project page objects (kanoaCustom first)
│   └── helpers/
│       ├── logging.ts             # structured run/test logging
│       └── waiters.ts             # condition-based waits (no fixed sleeps)
├── tests/
│   ├── smoke/                     # US1: gateway + project-open smoke
│   ├── platform/                  # Gateway health/restart/session suites
│   ├── kanoa/                     # assets/ materials/ production/ quality/
│   │                              # traceability/ inventory/ maintenance/
│   ├── custom/                    # navigation/ workflows/ integrations/
│   ├── api/                       # APIRequestContext suites (no invented endpoints)
│   ├── database/                  # optional read-only verification (skip when disabled)
│   └── visual/                    # opt-in screenshot/a11y suites + *-snapshots/
├── scripts/
│   ├── health-check.ts            # standalone gateway/project probe (exit-code friendly)
│   └── seed-test-data.ts          # authorized-env-only seeding via app functionality
│                                  # (reset-test-data.ts only if a safe, supported
│                                  #  cleanup path is verified; otherwise documented N/A)
└── reports/                       # gitignored: html/, junit.xml, traces/videos via config
```

**Structure Decision**: User-proposed layout adopted at repo root as
`ignition-kanoa-qa/` (research §3). Playwright `projects[]` in
`playwright.config.ts` are generated from `config/projects.ts` (one Chromium
project per Perspective project, e.g. `kanoaMES`, `kanoaCustom`), so suite
selection by project is `--project=<name>` and adding a project = registry
entry + page objects + tests, no core edits (FR-016/SC-004).
Docker: single `qa` service (`profiles: ["qa"]`) added to the existing
`docker-compose.yaml`; `.github/workflows/` gains network-gated QA workflows.

## Complexity Tracking

No Constitution violations — table intentionally omitted. (If a future
Gateway-side test endpoint is proposed, it enters through Principle VI
approval + this section, not silently.)
