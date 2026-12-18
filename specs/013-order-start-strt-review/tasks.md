# Tasks: Order Start on Confirm, STRT Notification, and Closed-Order Review

**Input**: Design documents from `/specs/013-order-start-strt-review/`

**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/

**Tests**: No automated test harness exists for this stack (spec 011 precedent). Verification tasks below are the manual quickstart scenarios from [quickstart.md](quickstart.md), recorded as evidence under `specs/013-order-start-strt-review/evidence/`. No test files are created.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- `RECV` = `services/ignition/projects/kanoaCustomCore/ignition/script-python/custom/ops/receiving/code.py`
- `MQTT` = `services/ignition/projects/kanoaCustomCore/ignition/script-python/custom/erp/mqtt/code.py`
- `SCHED` = `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receivingOrdersSchedule/view.json` (+ sibling `resource.json`)
- `RM` = `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` (+ sibling `resource.json`)
- `LOE` = `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor/view.json` (+ sibling `resource.json`)
- `FD` = `specs/013-order-start-strt-review`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Baselines and test-data provisioning shared by all stories

- [X] T001 Validate baseline JSON (`python3 -m json.tool`) of `SCHED`, `RM`, `LOE` and their sibling `resource.json` files; record sha256 of the six files in `FD/evidence/baseline.txt`; note pre-existing Gateway-churn files in `git status` as excluded from this feature
- [X] T002 Confirm the Principle VI approval record is present in `FD/plan.md` (approval for `startReceivingOrder`, `publishStartOnce`/`buildStrtPayload`, and the LOE `readOnly` extension) before any code is written; confirm no `kanoaAPP`/`KANOA_SCRIPTS` path will be touched
- [X] T003 Provision disposable test orders per `FD/quickstart.md` (ERP `Scheduled` via `tools/create-receiving-order.sh <fresh-number>`; local `Scheduled`; `Released`/`In Progress`/`Closed`/`Hold` states by documented one-off status adjustment of disposable copies only, never seed orders `0001`/`Rcv01`); record ids, sources, and statuses — including the null-source inventory check — in `FD/evidence/test-orders.md`
- [X] T004 Capture a baseline `COMP` payload for a disposable ERP order closed through the current UI into `FD/evidence/comp-before.xml` (regression fixture for T005; subscribe to the confirmations topic first)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: STRT publish machinery and the widened access predicate every story builds on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T005 Generalize `buildReceiveconf(headerValues, itemRows, status='COMP')` in `MQTT` (the at-least-one-row guard applying only to `COMP`) and add `buildStrtPayload(order, metadata, messageId)` emitting the header-only STRT envelope per `FD/contracts/receiveconf-strt-outbound.md` — preserved `_Columns`/`Table` blocks, `Status=STRT`, correct `RcvngOrderNum`, **zero** `ReceivingOrderItems_Row` elements, `minidom`-parseable; `COMP` output must stay identical to `FD/evidence/comp-before.xml`
- [X] T006 Implement `publishStartOnce(workOrderId)` in `MQTT` reusing the existing helpers (`_orderLock`, metadata get/set, `_pendingMessageId`, `_pendingAgeSeconds`, `_waitForLoopback`): markers `mqttStrtPending`/`mqttStrtSent` (value format `messageId|epochMillis`), source gate identical to COMP (skip only when a source name is present and ≠ `ERP_MQTT`; final decision at implementation approval gate after a positive-gate variant — see evidence/test-orders.md) and loopback timeouts/grace (10s/120s/15s), eligibility = status `In Progress`/`Closed` or pending-marker-exists with status not `Scheduled`/`Released`; **keep** the pending marker when `publishToTopic` raises (research R3 deviation); log start/outcome with `workOrderId`/`workOrderName`/`MessageID` via `custom.erp.mqtt` logger (depends on T005)
- [X] T007 [P] Widen `getReceivingOrder(workOrderId)` in `RECV` per `FD/contracts/receiving-access-and-views.md` C2: `In Progress` → `SUCCESS` + `accessMode='edit'`; `Closed` → `SUCCESS` + `accessMode='review'`; `Scheduled`/`Released` → `NOT_ELIGIBLE` ("return to the schedule and Confirm to start"); missing/other incl. `Hold` → existing `NOT_ELIGIBLE`; `data.order` (`_orderSummary`) shape unchanged

**Checkpoint**: Foundation ready — STRT can be published once-only and Receive Material can resolve edit/review/block canonically

---

## Phase 3: User Story 1 - Starting a Scheduled or Released Order (Priority: P1) 🎯 MVP

**Goal**: btnConfirm on a `Scheduled`/`Released` order persists `In Progress`, publishes exactly one header-only STRT for ERP orders (none for local), and opens Receive Material editable.

**Independent Test**: Per `FD/quickstart.md` V1+V2 — ERP `Scheduled` and local `Released` disposable orders each transition exactly once and open editable; one STRT for the ERP order, zero for the local order; second click sends no second STRT.

### Implementation for User Story 1

- [X] T008 [US1] Implement `startReceivingOrder(workOrderId, authUser)` in `RECV` for the `Scheduled`/`Released` branch per contract C1: `_acquireOrderLock`, `getAuthenticatedUserId`, canonical reload, resolve `In Progress` id via `getProductionOrderStates`, `updateProductionOrderField`, reload-verify `In Progress` (fail-hard: no navigation data, no STRT on any resolution/write/verify failure), then try/except hook to `custom.erp.mqtt.publishStartOnce`; return envelope with `transitioned=true`, `accessMode='edit'`, fresh `order`, and `strtStatus` (`SENT`/`PENDING`/`ALREADY_SENT`/`SKIPPED_NOT_ERP`) (depends on T006, T007)
- [X] T009 [US1] Rewrite the `btnConfirm` `onActionPerformed` script in `SCHED`: keep the no-selection guard; call `custom.ops.receiving.startReceivingOrder(selected.workOrderId, self.session.props.auth.user)`; on `SUCCESS` navigate to `training/receiveMaterial` with today's params but the fresh returned `order` (plus a warning toast first when `strtStatus='PENDING'`); on non-`SUCCESS` stay and show a visible error toast with the returned message (depends on T008)
- [X] T010 [US1] Update `attributes.lastModificationSignature`/`lastModification` in `SCHED`'s sibling `resource.json` to match the edited `SCHED` view, keeping `scope`/`version`/`overridable`/`files` unchanged (depends on T009)
- [X] T011 [US1] Verify US1 manually per `FD/quickstart.md` V1 (ERP `Scheduled`: persisted `In Progress`, editable open, exactly one header-only STRT subscribed on the topic, `mqttStrtSent` marker) and V2 (local `Released`: transition, zero STRT over one timer cycle), plus the double-click case; record payloads/logs in `FD/evidence/us1-start.md`

**Checkpoint**: US1 fully functional — this is the MVP (start + STRT + editable open); resume/review branches not yet wired

---

## Phase 4: User Story 2 - Resuming an In Progress Order (Priority: P1)

**Goal**: btnConfirm on an `In Progress` order opens Receive Material fully editable with no status change and no new STRT; closing from there still publishes exactly one COMP.

**Independent Test**: Per `FD/quickstart.md` V3 — open the started order again, receive/confirm-close it through the existing flow; exactly one `COMP`, no second STRT, all prior displays unchanged.

### Implementation for User Story 2

- [X] T012 [US2] Add the `In Progress` resume branch to `startReceivingOrder` in `RECV`: return `SUCCESS` with `transitioned=false`, `accessMode='edit'`, fresh `order`, `strtStatus='NONE'`; no status write, no `publishStartOnce` call, no new pending marker (depends on T008)
- [X] T013 [US2] Verify US2 manually per `FD/quickstart.md` V3: resumed order is fully editable, status unchanged on open, closing publishes exactly one `COMP` (per spec 011 rows) and no second STRT; record in `FD/evidence/us2-resume.md` (depends on T012)

**Checkpoint**: US2 works independently — resume is a no-op for status/ERP; US1 start numbers still exactly-once

---

## Phase 5: User Story 3 - Reviewing a Closed Order (Priority: P1)

**Goal**: btnConfirm (or direct access) on a `Closed` order opens Receive Material read-only: Confirm not shown, tank/Actual Qty/lot mutations disabled-but-visible, lots reviewable, Back only.

**Independent Test**: Per `FD/quickstart.md` V4 — `Closed` order with lots opens review-only via btnConfirm and via forged direct params; nothing changes afterwards; direct `Scheduled` access shows the no-eligible state.

### Implementation for User Story 3

- [X] T014 [US3] Add the `Closed` review branch to `startReceivingOrder` in `RECV`: return `SUCCESS` with `transitioned=false`, `accessMode='review'`, fresh `order`, `strtStatus='NONE'`; no status write, no publish (depends on T012)
- [X] T015 [US3] Make `RM` load canonically and render review mode: `onStartup` always calls `getReceivingOrder(workOrderId)` when known (ignore param-carried `order` for eligibility/mode; keep param `orderNotes`/`scheduledStart`), sets new `custom.readOnly` from `accessMode` (review suppresses target-qty error messages and shows received qty in Actual Qty); `btnSubmit` display becomes an expr-struct transform requiring not-readOnly AND `orderLotCount > 0` AND tank selected; `numActualQty` enabled ANDed with not-readOnly; `receivingTankSelected` handler early-returns in read-only and reverts via `clearSelection` without changing `tankAssetId` (depends on T007, T014)
- [X] T016 [P] [US3] Add optional `params.readOnly` (default `false`) to `LOE`: `props.enabled` bindings (not-readOnly) on both sections' add/edit/delete/clear-selection buttons, `btnClear`, `btnSave`; extend existing enabled transforms of `ddLotOperation`, `dateTimeInput`, output add button; early-return guards (`if self.view.params.readOnly: return`) in all mutation button scripts, `btnUpdateLotOperation`, `saveLotOperation`, and handlers `sendOutputLotEvent`/`sendInputLotEvent`/`opAssetSelected`; tables and `btnClose` unchanged; bind `props.params.readOnly ← view.custom.readOnly` in `RM` using the existing property-binding pattern (depends on T015 for the binding half; LOE half is a different file)
- [X] T017 [US3] Update `attributes.lastModificationSignature`/`lastModification` in the sibling `resource.json` files of `RM` and `LOE` to match the edited views, keeping `scope`/`version`/`overridable`/`files` unchanged (depends on T015, T016)
- [X] T018 [US3] Verify US3 manually per `FD/quickstart.md` V4: review via btnConfirm (Confirm absent, all edit controls disabled, lots visible, Back works, order unchanged, zero topic messages), forged direct-access `Closed` still review, direct `Scheduled` shows no-eligible state; record in `FD/evidence/us3-review.md` (depends on T017)

**Checkpoint**: All three P1 stories work independently — start, resume, review

---

## Phase 6: User Story 4 - Start Notification Survives Broker Failures, Exactly Once (Priority: P2)

**Goal**: A start attempted during a broker outage still navigates fail-soft with a warning, and the pending STRT is delivered exactly once by the existing timer after recovery — across restarts and re-clicks.

**Independent Test**: Per `FD/quickstart.md` V5+V7 — broker down at start: `In Progress` + editable + warning + pending marker; broker restored: exactly one STRT with the pending MessageID, no operator action; Gateway restart introduces no duplicates.

### Implementation for User Story 4

- [X] T019 [US4] Extend `retryPendingConfirmations` in `MQTT` with the STRT scan after the COMP scan: candidates = `ERP_MQTT` orders (`workOrderSourceId` filter) in `In Progress`/`Closed` with `mqttStrtPending` present and `mqttStrtSent` absent; call `publishStartOnce` per candidate; log separate `STRT retry start/outcome` counts; COMP scan behavior unchanged (depends on T006)
- [X] T020 [US4] Verify US4 fail-soft/recovery per `FD/quickstart.md` V5 (**ask the user before stopping the broker**): broker-down start warns and navigates, marker stays pending, delivery completes within ~2 timer cycles of recovery with the same MessageID, local-order negative control shows no warning/markers; record in `FD/evidence/us4-retry.md` (depends on T019, T011)
- [X] T021 [US4] Verify restart idempotency per `FD/quickstart.md` V7 (**ask the user before restarting the Gateway**): after restart + one timer cycle, zero duplicate STRT/COMP and markers unchanged; record in `FD/evidence/us4-restart.md` (depends on T020)

**Checkpoint**: US4 works — starts are exactly-once under outage, retry, and restart

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, static guards, blocked-status/races sweep, and regression proof

- [X] T022 [P] Update `README.md` MQTT section: STRT is now implemented (Stage 2, spec 013) — remove/qualify the "no STRT" statements, document the header-only STRT trigger/markers/topic, and point to `FD/contracts/receiveconf-strt-outbound.md`; leave spec 011 artifacts untouched
- [X] T023 Run static guards S1–S5 from `FD/quickstart.md` (JSON parse of all edited views/resources, Jython compile in Gateway container, `git diff --stat` scope incl. zero `kanoaAPP`/`KANOA_SCRIPTS` changes, COMP payload equivalence vs `FD/evidence/comp-before.xml`, clean Gateway logs); record outputs in `FD/evidence/static-checks.md`
- [X] T024 Execute the blocked-status/race sweep V6 and regression sweep V8 from `FD/quickstart.md` (`Hold`/`Completed`/missing/no-selection block with zero side effects; two-session race on one `Scheduled` order starts exactly once; pending Transfers, filters, due date, received-lots, item prefill unchanged; no secrets in saved log excerpts); record in `FD/evidence/blocked-and-regression.md`
- [X] T025 Append an "Implementation notes" section to this `tasks.md` recording deviations (incl. the deprecated `receivingOrdersSchedule_ai_old` impact from research R2 and any Designer-verified style-binding choice from T016), then mark completed tasks `[X]` and summarize evidence paths

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately; T004 (COMP baseline) must finish before T005 changes the builder
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories. T005 → T006 sequential (same file `MQTT`); T007 (`RECV`) is independent and may run in parallel
- **User Stories (Phase 3+)**: All depend on Foundational completion
  - US1 (Phase 3) is the MVP and the natural first delivery
  - US2 (Phase 4) branches inside the same `startReceivingOrder` function as US1 — sequential after T008 in one file, but independently testable
  - US3 (Phase 5) depends on the widened `getReceivingOrder` (T007) and US2's function shape (T012); its two view halves (`RM`, `LOE`) are different files and may proceed in parallel
  - US4 (Phase 6) depends on `publishStartOnce` (T006) and a started order with a pending marker (T011/T020 flow)
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational + T008 (same function/file as US1) — may integrate with US1 but is independently testable via V3
- **User Story 3 (P1)**: Can start after Foundational (T007) — integrates with `startReceivingOrder` branches and `RM`/`LOE` views, independently testable via V4
- **User Story 4 (P2)**: Can start after Foundational (T006) — needs a US1-started order to test recovery, independently testable via V5/V7

### Within Each User Story

- Models/services before endpoints/views (here: `MQTT`/`RECV` functions before view scripts)
- Story complete (incl. its verify task) before moving to next priority in sequential execution
- Verification tasks run against the running Gateway; Gateway restart/broker-stop steps require asking the user first

### Parallel Opportunities

- T001 and T002 can run in parallel (different artifacts); T003/T004 are sequential provisioning steps
- T007 [P] can run in parallel with the T005 → T006 chain (different files: `RECV` vs `MQTT`)
- In US3, T016's LOE half and T015's `RM` half are different files — run in parallel; the `readOnly` binding in `RM` lands with T015
- T022 [P] (README) can run in parallel with any verification task; stories themselves are same-file-sequential (`RECV`) so a single implementer should run phases in order

---

## Parallel Example: User Story 3

```bash
# Two view files, no shared edits — launch together after T014:
Task: "T015 [US3] RM canonical load + readOnly control matrix in training/receiveMaterial/view.json"
Task: "T016 [US3] LOE params.readOnly + enabled bindings + guards in components/lotOperationEditor/view.json"
# Then T017 updates both sibling resource.json files, then T018 verifies V4.
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (baselines + COMP fixture + disposable orders)
2. Complete Phase 2: Foundational (STRT builder/publisher + widened `getReceivingOrder`)
3. Complete Phase 3: User Story 1 (start transition + btnConfirm + V1/V2)
4. **STOP and VALIDATE**: US1 independently testable — Scheduled/Released start exactly once, ERP STRT delivered, local order silent
5. Demo/deploy the start flow; resume/review/retry follow incrementally

### Incremental Delivery

1. Setup + Foundational → STRT publishable, access predicate canonical
2. Add US1 → Test V1/V2 → MVP (start + notify + edit)
3. Add US2 → Test V3 → resume is side-effect-free, close still single-COMP
4. Add US3 → Test V4 → Closed review-only on every entry path
5. Add US4 → Test V5/V7 → outage/restart-proof exactly-once STRT
6. Polish → README, static guards, blocked/race + regression sweeps, evidence complete

### Parallel Team Strategy

With multiple developers (note the `RECV` same-file constraint):

1. Team completes Setup + Foundational together (one lane `MQTT` T005→T006, one lane `RECV` T007)
2. Once Foundational is done:
   - Developer A: US1 → US2 → US4 (`RECV` branches + `MQTT` scan, sequential in-file)
   - Developer B: US3 view halves (`RM` T015 / `LOE` T016 in parallel), coordinating the `readOnly` binding
3. Polish tasks close out documentation and sweeps

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks
- [Story] label maps task to specific user story for traceability (Setup/Foundational/Polish carry no label)
- Each user story should be independently completable and testable via its quickstart scenarios (V1/V2, V3, V4, V5/V7)
- Commit after each task or logical group; keep Gateway-churn files out of commits (see T001/T023)
- Ask the user before any Gateway restart (T021) or broker stop (T020)
- Avoid: vague tasks, same-file parallel edits, cross-story dependencies that break independence

## Implementation notes (drafted at handoff checkpoint, 2026-12-17 — T025 completes on the continuator machine)

Implemented and statically verified: `RECV` (`startReceivingOrder` all branches, widened
`getReceivingOrder`), `MQTT` (`buildStrtPayload`, generalized `buildReceiveconf`, `publishStartOnce`,
STRT timer scan), `SCHED` btnConfirm rewrite, `RM` canonical load + `custom.readOnly` control matrix +
tank handler guard, `LOE` `params.readOnly` bindings/guards, three `resource.json` signature/timestamp
updates, `README.md` STRT section. Verified so far: Jython 2.7 compile of both modules (container
Jython), syntax compile of all 22 changed/new view scripts (dedent-wrapped), JSON validity, COMP
payload byte-identical before/after (`evidence/comp-before.xml`), STRT fixture header-only with zero
item rows (`evidence/strt-fixture.xml`), Gateway restart loaded the new code (COMP/STRT retry log
lines, no module errors) before the host restarted and interrupted UI verification.

Deviations from task wording (all recorded in `evidence/`):

- **T003**: no shell-accessible Gateway script console exists here, so the `Released`/local test
  order (`TST_RCV_013C1`) was set by a one-off SQL status/source flip on that fresh disposable copy
  only (local dev DB; seed orders untouched). See `evidence/test-orders.md`.
- **T004**: COMP baseline captured by executing the original builder code under the container's
  Jython 2.7.4 with fixed inputs (deterministic), not by a UI close. Equivalence after the refactor
  was proven byte-for-byte against it.
- **Source gate**: a positive `ERP_MQTT`-only gate was implemented first (NULL-source seed orders
  exist), then reverted to COMP parity on the requester's explicit decision at the implementation
  approval gate, before first load. `evidence/test-orders.md` keeps the full history.
- **T008/T012/T014**: `startReceivingOrder` landed all three branches in one coherent function;
  their checkboxes were marked at code completion, with verification still tracked by
  T011/T013/T018.
- **`resource.json` signatures**: set to `sha256(view.json)` + current UTC timestamp (best effort;
  the Designer-internal signature is not reproducible without a Designer export, thumbnails were not
  regenerated, and the Gateway rewrites these on start — see README churn list).
- **Tank selector styling (T016)**: functional handler guard implemented; no container dim styling
  (research R5 fallback). Designer-visible styling remains to be confirmed in T018.
- **Deprecated view impact (research R2)**: `deprecated/receivingOrdersSchedule_ai_old` btnConfirm
  relied on `getReceivingOrder` accepting `Scheduled`; it now receives `NOT_ELIGIBLE` for pre-start
  orders. Out of scope per spec 009, recorded here deliberately.

Environment note (not in git): the Gateway container's `wrapper.java.maxmemory` was raised
1024 → 4096 **in the container layer only** (`data/ignition.conf` is not bind-mounted) because
Perspective project fetches OOM at 1024 MB on a fresh JVM (`java.lang.OutOfMemoryError` at
`Routes.getProject`, reproduced for untouched `kanoaMES` too — environment issue, not this feature).
Backup inside the container at `/tmp/ignition.conf.spec013.bak` (lost on recreate).

### Handoff checklist for the continuator machine

1. `git checkout 013-order-start-strt-review` (this commit). Machine-local files that do **not**
   transfer: `.env`, `ignition-kanoa-qa/.env` (copy securely out-of-band; never commit),
   `.specify/feature.json` (regenerated by speckit setup; point it at `specs/013-order-start-strt-review`).
2. `podman compose up -d db mosquitto kanoa`; reapply the heap bump:
   `podman exec training-plant-kanoa-mes_kanoa_1 sh -c 'sed -i "s/^wrapper.java.maxmemory=.*/wrapper.java.maxmemory=4096/" /usr/local/bin/ignition/data/ignition.conf'`
   then `gwcmd.sh -r` inside the container (ask the user first per repo convention; approvals for
   gateway restarts and one broker stop were granted 2026-12-17 and may be re-confirmed).
3. Recreate test data per `evidence/test-orders.md` (the DB volume does not transfer: orders
   3008–3010 will not exist; the Closed-with-lots orders 1009/1013 likewise — reprovision equivalents).
4. Credentials for UI verification live in `ignition-kanoa-qa/.env` (`QA_USER_ADMIN_*` /
   `QA_USER_SUPERVISOR_*`); the QA framework's own login spike is incomplete (guest session,
   SIGN IN outside viewport) — a DOM-click on `.sign-out-button` was the in-progress workaround
   when the host restarted.
5. Remaining tasks: T011 (V1/V2), T013 (V3), T018 (V4), T020 (V5 broker-down), T021 (V7 restart),
   T023 (static guards incl. log sweep), T024 (V6/V8), then finish this section and mark T025.

### Verification addendum (2026-12-18, continuator machine — same host/DB volume resumed)

All runtime scenarios were executed against the running stack via an
authenticated Playwright session (stepwise IdP login: username → CONTINUE →
password → CONTINUE; credentials read programmatically from
`ignition-kanoa-qa/.env`, never logged). Results: V1/V2 PASS
(`evidence/us1-start.md`), V3/US2 PASS (`evidence/us2-resume.md`), V4 PASS
with one race found and fixed (below), V5 PASS (`evidence/us4-retry.md`),
V6 PASS and V7 PASS (`evidence/blocked-and-regression.md`,
`evidence/us4-restart.md`), statics S1–S5 PASS (`evidence/static-checks.md`).

Race fix (deviation from research R5, recorded in `evidence/us3-review.md`):
in 3 of 5 initial Closed-review runs the lot editor's `+` remained enabled
(embedded-view `params.readOnly` propagation raced LOE mount vs RM
`onStartup`). Hardened by (1) deriving read-only canonically **inside**
the lot editor (`custom.readOnly` binding on `workOrderId` via
`getReceivingOrder` accessMode; all LOE bindings/guards rekeyed to it) and
(2) hiding the embedded editor until RM `custom.loading` clears. Two
post-fix V4PLUS runs: `+` disabled, no popup; edit-mode resume unaffected.
`params.readOnly` binding from RM is retained (now redundant but harmless).
This change is included in the final commit for this feature; research R5
and contract C6 should be read with this addendum.

Not driven (honest residuals): true two-browser simultaneous race
(covered by sequential double-invoke + per-order lock), missing-order
delete-mid-flow (code-reviewed NOT_ELIGIBLE path), Pending Transfers
screen click-through (untouched by this diff; schedule/COMP regressions
exercised live instead), forged-param direct RM access (no configured
page route for deep links; canonical-mode construction + LOE derivation
cover it). Temporary Playwright scripts used for verification were
deleted before the final commit; `ignition-kanoa-qa/.env` was not modified.
