# Quickstart Validation Guide: Ignition-Kanoa Automated QA Framework

**Feature**: 012-ignition-kanoa-qa | **Date**: 2026-12-17
**Purpose**: Runnable scenarios proving the framework works end-to-end (FR-030).
Contracts: [cli-and-config.md](./contracts/cli-and-config.md) ·
[fixtures.md](./contracts/fixtures.md) · Model: [data-model.md](./data-model.md)

> All scenarios assume the **existing** application stack (unchanged by this
> feature) plus the new `ignition-kanoa-qa/` project. Commands are run from the
> repository root unless noted. On this machine the stack runs under Podman
> Compose; `podman compose` substitutes for `docker compose` 1:1.

## Prerequisites

1. Existing stack running and healthy (Gateway on `localhost:8088` or the
   Traefik hostname; `db` healthy):

   ```bash
   podman compose up -d && podman compose ps
   curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8088/   # expect a redirect/response, not connection-refused
   ```

2. Node.js ≥ 22 and npm (`node --version`).
3. Ignition test users for the roles you will exercise (provisioned in the
   Designer/Gateway user source, per README of `ignition-kanoa-qa/`), values
   supplied **only** via `.env`/CI secrets — never committed.

## Scenario 1 — Install and static checks (no Gateway needed)

```bash
cd ignition-kanoa-qa
cp .env.example .env        # fill QA_* values locally; never commit .env
npm ci                      # pinned install from lockfile
npx playwright install chromium
npm run typecheck           # expect: exit 0, no errors (strict TS)
npm run lint                # expect: exit 0
npm run format:check        # expect: exit 0
```

**Pass criteria**: all three checks exit 0 (Acceptance 1–2).

## Scenario 2 — Gateway health probe (US1, no browser)

```bash
npm run health-check
```

**Pass**: prints `gateway: ok` and per-project `kanoaMES` / `kanoaCustom` ok
lines, exit 0, well under the configured timeouts (SC-001).
**Negative check**: stop the stack (`docker compose stop kanoa`), rerun —
expect `gateway: unreachable/timeout`, exit 1, completing promptly (no hang);
restart the stack to restore.

## Scenario 3 — Safety gate blocks unsafe writes (US2 / SC-002)

```bash
# (a) no authorization configured:
QA_ALLOW_WRITES= npm run seed-test-data ; echo "exit=$?"
# (b) hostname-only confidence (even with a 'test'-named URL): same expectation
# (c) fully authorized local-dev environment only:
QA_ALLOW_WRITES=true npm run seed-test-data ; echo "exit=$?"
```

**Pass**: (a) and (b) blocked before any write, exit 3/message naming the
missing condition; (c) proceeds in the disposable local stack only.

## Scenario 4 — Smoke suites: Kanoa + custom project (US1/US3/SC-003)

```bash
npm run test:smoke -- --project=kanoaMES
npm run test:smoke -- --project=kanoaCustom
npm run test:platform
```

**Pass**: each project opens authenticated under its configured role, landing
expectation met; reports appear at `reports/html/index.html` and
`reports/junit.xml` with **no** screenshots/videos/traces required on success.

**Known-environment note**: if the local stack's 2-hour Kanoa trial license
has expired, Kanoa tests must fail classified as `license-expired`
(environment issue to renew via the Gateway UI), not as assertion failures —
verify the classification text in the report/output.

## Scenario 5 — Failure evidence (US7 / SC-005)

```bash
# run any single test forced to fail (implementation provides a documented
# one-off pattern, e.g. a temporary spec or env-triggered assertion):
npm test -- --project=kanoaMES <that-spec>
ls test-results/            # expect screenshot + trace for the failed test
# reports/html/index.html and reports/junit.xml still generated
```

**Pass**: HTML + JUnit exist and evidence is retrievable without rerunning.

## Scenario 6 — Optional database verification (US6 / SC-006)

```bash
npm run test:db                                   # DB disabled → skipped with reason, exit reflects skip policy
QA_DB_ENABLED=true npm run test:db                # read-only login → connectivity + assertion outcomes
npm run test:smoke -- --project=kanoaMES          # UI unaffected either way
```

**Pass**: disabled ⇒ clean skip; enabled ⇒ parameterized read-only checks
pass/fail observably; smoke pass rate identical in both modes.

## Scenario 7 — Dockerized QA execution (US7 / SC-007)

```bash
cd ..                                             # repository root
cp ignition-kanoa-qa/.env.example ignition-kanoa-qa/.env   # container values: http://kanoa:8088, db:1433
podman compose --profile qa up qa --abort-on-container-exit
# equivalent host path remains: cd ignition-kanoa-qa && npm run test:smoke
```

**Pass**: `qa` service runs the smoke suite against `http://kanoa:8088` on the
Compose network, reports written back via the mount, **no ports published**,
and a plain `podman compose up -d` (no profile) still yields exactly the
original four services.

## Scenario 8 — Add-a-project extension drill (US4 / SC-004)

Following `ignition-kanoa-qa/README.md` §"Adding a Perspective project":
register a second already-existing runnable project (e.g. `kanoaTablet`) in
`config/projects.ts`, add its smoke spec + page object from spike evidence,
run `--project=<new>` and re-run Scenarios 4's projects.

**Pass**: new project green; prior projects unaffected; `git diff` shows no
changes under `src/core/` for the onboarding.

## CI validation (when workflows land)

Push/PR triggers `qa-smoke` (network-gated preflight first — fails loudly if
the Gateway is unreachable from the runner, never silently skips); nightly
runs the full non-destructive set. Verify report artifacts are uploaded and
the job status matches the Playwright exit code.
