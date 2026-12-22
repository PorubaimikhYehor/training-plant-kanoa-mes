# Tasks: Inline Output Lots on Receive Material

**Input**: Design documents from `/specs/016-inline-output-lots/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Included — the spec.md Testing section explicitly requests verification (static checks + manual Gateway scenarios V1–V13 in quickstart.md), so each user story phase includes its verification tasks with evidence files. No TDD red/green cycle: scenarios verify transplanted, already-proven behaviour.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story. All view edits are in one file (`RM` below), so in practice tasks execute sequentially even where parallel staffing is possible.

## Path Conventions

- **FD**: `specs/016-inline-output-lots`
- **VIEWS**: `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views`
- **RM**: `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`
- **RM_RES**: `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/resource.json`
- **OLE**: `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/outputLotEventEditor/view.json`
- **LOE**: `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor` (`view.json`, `resource.json`, `thumbnail.png`)

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm approvals/scope and capture the pre-change baseline before any view edit.

- [x] T001 Confirm Principle VI approval and A1 scope (verbatim move + delete `components/lotOperationEditor`, no `kanoaAPP`/`KANOA_SCRIPTS` touch) in `specs/016-inline-output-lots/plan.md` Constitution Check and `specs/016-inline-output-lots/research.md` R1–R10 before editing any view
- [x] T002 [P] Capture baseline in `specs/016-inline-output-lots/evidence/baseline.md`: sole-consumer grep for `"path": "components/lotOperationEditor"` in `kanoaCustomCore` (only `training/receiveMaterial/view.json`), `python3 -m json.tool` validity of RM/OLE/LOE views, and `git diff --name-only -- services/ignition/projects/kanoaAPP services/ignition/projects/KANOA_SCRIPTS` (expected empty)
- [ ] T003 Prepare disposable test orders per `specs/016-inline-output-lots/quickstart.md` Prerequisites (one order with earlier-visit lots, one disposable `Closed` order with lots; never seed orders) and record order identifiers in `specs/016-inline-output-lots/evidence/baseline.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Structural transplant that every user story depends on — inline `flxOutputLots`, ported state/bindings, ported save handler/method, embedded view removed. No user story work can begin until this phase is complete (research R1–R6, R8).

**⚠️ CRITICAL**: The `EmbeddedView` removal and the page `sendOutputLotEvent` handler MUST land together (research R6): two live page-scope handlers would double-process one lot save.

- [x] T004 Replace root children/3 `EmbeddedView` in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` with the `flxOutputLots` subtree copied from `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor/view.json` (`domId`s unchanged: `flxOutputLots`, `btnAddLotEvent-1`, `btnEditLotEvent-1`, `btnDeleteLotEvent-1`, `table-1`; position `basis: 200px`)
- [x] T005 Add custom properties to `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` with exact defaults: `lotOperationEvent = {lotId: null, lotOperationEventId: null, lotOperationId: null}`; `lotOperationEventInfo` = editor row keys all-null; `display = {allowInputLots: false, allowOutputLots: false}`; `lotOperations` = snapshot copied from the editor view; `outputLotEvents = {data: [], selection: {col: null, data: [], row: null}}`; `security = {config: {}, userCRUD: null, userId: null}` (research R8 — do not copy editor Designer-session snapshots)
- [x] T006 Port view bindings into `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: `custom.outputLotEvents.data` (struct `params` → `{view.custom.lotOperationEvent}`, `workOrderId` → `{view.custom.order.workOrderId}`, transform merge/dedupe/newest-first verbatim with `lotOperationName = 'Receive'`); `custom.lotOperationEventInfo` (path → `view.custom.lotOperationEvent`, Receive-id injection verbatim); `custom.display` (struct without `lotOperationName`, lock hardcoded `True`) + `custom.lotOperations` (unchanged editor binding)
- [x] T007 Port unchanged bindings `custom.security` and `custom.outputLotEvents.userAction` from `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor/view.json` into `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`; do NOT add a `custom.readOnly` binding (research R4 — page startup `custom.readOnly` is the single source)
- [x] T008 Port root scripts into `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: custom method `saveLotOperation()` adapted (`inputLotEvents = []`; order-mode check via `(self.view.custom.order or {}).get('workOrderId')`; event-id write-back by dict-copy assign to `custom.lotOperationEvent['lotOperationEventId']`; failure branch must not overwrite it; input-lot `refreshBinding` lines removed; filtering/header-mirror/toast/`lotUpdate` logic verbatim) and handler `sendOutputLotEvent` (pageScope; `workOrderId` injected from `custom.order` when missing; earlier-lot `updateLotEvent` branch verbatim; replies `outputLotEventSaved {ok, message}` page-scope); do NOT port `opAssetSelected`/`sendInputLotEvent`
- [x] T009 Validate `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` with `python3 -m json.tool` and run the pre-deletion assertions from `specs/016-inline-output-lots/quickstart.md` Step 1b (`flxOutputLots` present, no `components/lotOperationEditor` reference in RM, exactly one `"messageType": "sendOutputLotEvent"` handler); record output in `specs/016-inline-output-lots/evidence/baseline.md`
- [ ] T010 Export `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` from Designer (regenerates `resource.json` signatures), restart/scan the local Gateway project, and confirm the project loads with no view errors in the log while `components/lotOperationEditor` still exists on disk but is no longer embedded

**Checkpoint**: Foundation ready — page loads with inline Output Lots skeleton, exactly one lot-save handler exists, user story implementation can begin.

---

## Phase 3: User Story 1 - Receive lots directly on the Receive Material page (Priority: P1) 🎯 MVP

**Goal**: Operator adds a received lot with **+** from the inline Output Lots section, with today's defaults (order item/unit, RCV serial, order number), and sees it in the table without reload; failed saves keep the editor open without duplicates.

**Independent Test**: quickstart V1 (structure + earlier lots listed) and V2 (**+** defaults → save → row appears exactly once), plus V3 (failed-save retry / double-click → zero duplicates).

### Tests for User Story 1

- [ ] T011 [US1] Run quickstart V1 + V2 from `specs/016-inline-output-lots/quickstart.md` against the disposable order from T003 and record lot numbers, card values and **+**-to-visible timing in `specs/016-inline-output-lots/evidence/us1-create-lot.md`
- [ ] T012 [US1] Run quickstart V3 (failed save retry, double-click save) from `specs/016-inline-output-lots/quickstart.md`; verify zero duplicate lots (SC-002) and record results in `specs/016-inline-output-lots/evidence/us1-create-lot.md`

### Implementation for User Story 1

- [x] T013 [US1] Adapt `btnAddLotEvent-1` script in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: `order = self.view.custom.order or {}`; popup `params.value` = `{lotEventId: None, lotOperationEventId: lotOperationEventInfo['lotOperationEventId'], lotId: <lotOperationEventInfo.lotId only if len(outputLotEvents.data) == 0 else None>, lotOperationId, assetId, workOrderId: order.get('workOrderId'), hideOperationHeader: True, serialName: 'RCV', workOrderName: order.get('orderNumber'), itemId: order.get('itemId'), itemUnitId: order.get('itemUnitId')}` opened on popup id `outputLotEditor` path `components/outputLotEventEditor` (contracts §4 create row)
- [x] T014 [US1] Simplify `btnAddLotEvent-1` bindings in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: tooltip struct `{workOrderId: "{view.custom.order.workOrderId}"}` with constant transform `return 'Add Output Lot Event'`; enabled struct `{readOnly: "{view.custom.readOnly}", userAction: "{view.custom.outputLotEvents.userAction}"}` with transform `if readOnly: return False` else `return value['userAction']['canCreate']`
- [x] T015 [US1] Audit transplanted table bindings in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: `props.data` → `view.custom.outputLotEvents.data`, bidirectional `selection.data/row/col` → `view.custom.outputLotEvents.selection.*`, locale `dateFormat` transform unchanged; fix any path drift from the editor source

**Checkpoint**: US1 independently testable — V1/V2/V3 pass (run T011/T012 after T013–T015; if V-scenarios ran earlier in sequence, re-run them after these adaptations).

---

## Phase 4: User Story 2 - Maintain lots received earlier (Priority: P2)

**Goal**: Earlier-visit lots are listed, edited in place (event/time/location preserved, item/unit immutable), and deleted from the inline table, with no lot moved or duplicated into the current visit.

**Independent Test**: quickstart V5 (earlier list + edit-in-place + item/unit refusal), V4 (current-visit edit), V6 (multi-lot visit grouping), V7 (delete/clear-selection/delete-last).

### Tests for User Story 2

- [ ] T016 [US2] Run quickstart V4 + V5 from `specs/016-inline-output-lots/quickstart.md`; verify earlier-lot time/location unchanged and item/unit change refused with `"Item and unit of a lot received earlier cannot be changed here."`; record in `specs/016-inline-output-lots/evidence/us2-maintain-lots.md`
- [ ] T017 [US2] Run quickstart V6 + V7 from `specs/016-inline-output-lots/quickstart.md` (grouping/no-move, delete, clear-selection with no selection, delete-last-lot); record in `specs/016-inline-output-lots/evidence/us2-maintain-lots.md`

### Implementation for User Story 2

- [x] T018 [US2] Adapt `btnEditLotEvent-1` script in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: `hideOperationHeader: True` constant; `lotOperationEventId` taken from the selected row when present (earlier-event lots open in their own event); edit params contain NO `itemId`/`itemUnitId`/`serialName`/`workOrderName` defaults (contracts §4 edit row)
- [x] T019 [US2] Verify in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` that `btnDeleteLotEvent-1` (verbatim: `deleteLotEvent(lotEventId, self.view.custom.security.userId)`, toast, `refreshBinding("custom.outputLotEvents.data")`, `sendMessage('lotUpdate', {})`) and `btnClearSelection-1` (verbatim selection clearing) plus the `if self.view.custom.readOnly: return` guard in edit/delete scripts survived the transplant unchanged
- [x] T020 [US2] Audit the `sendOutputLotEvent` handler earlier-lot branch ported by T008 in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` against the editor source: verbatim constraint "Item and unit of a lot received earlier cannot be changed here"; `updateLotEvent` called with the row's own `lotOperationEventId`; never routed through the current event's `executeLotOperation`

**Checkpoint**: US1 + US2 both work independently (V1–V7 pass).

---

## Phase 5: User Story 3 - Review mode and receipt confirmation unchanged (Priority: P3)

**Goal**: Closed-order review (read-only, lots readable), permission gating, quantity-card recalculation, and Confirm receipt behave exactly as before the move.

**Independent Test**: quickstart V8 (recalculation), V9 (permission-limited user), V10 (Closed review, zero mutations), V11 (fully received blocked), V12 (Confirm regression).

### Tests for User Story 3

- [ ] T021 [US3] Run quickstart V8 + V11 from `specs/016-inline-output-lots/quickstart.md` (Actual = Σ table quantities and Remaining = max(Target − Actual, 0) after every mutation; fully-received block); record in `specs/016-inline-output-lots/evidence/us3-review-confirm.md`
- [ ] T022 [US3] Run quickstart V9 + V10 from `specs/016-inline-output-lots/quickstart.md` (user without lot permission; Closed order review with all lot actions disabled-but-visible); record in `specs/016-inline-output-lots/evidence/us3-review-confirm.md`
- [ ] T023 [US3] Run quickstart V12 (Confirm visibility rule, transfer + close, schedule consistency, ERP notification counts per spec 008/011/013 practice) from `specs/016-inline-output-lots/quickstart.md`; record in `specs/016-inline-output-lots/evidence/us3-review-confirm.md`

### Implementation for User Story 3

- [x] T024 [US3] Audit single-source read-only wiring in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: transplanted buttons guard on page `custom.readOnly` (startup canonical `getReceivingOrder` access mode, spec 013), no `custom.readOnly` binding exists, and the deleted `EmbeddedView`'s dead `props.params.readOnly` binding is gone with the node
- [x] T025 [US3] Audit permission bindings in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` against data-model constraints verbatim: "`canCreate` requires gateway admin or `configureLots` permission; `canUpdate`/`canDelete` additionally require a selected row" — button `position.display` follows `userAction`, enablement additionally honours `readOnly`
- [x] T026 [US3] Audit the unchanged surroundings in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json`: `lotUpdate` handler (reloads `getReceivedQtyForOrder`, refreshes `custom.orderLotCount`), `confirmReceiveOrder` handler, tank selector handlers and startup script are byte-identical to baseline except where T004–T008/T013–T015/T018 require; save method and delete button send page-scope `lotUpdate`

**Checkpoint**: All user stories independently functional (V1–V12 pass).

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Remove the old editor view, final static/regression proof, and evidence completion. Gate: T028 starts only after T011/T012/T016/T017/T021–T023 all pass.

- [x] T027 [P] Apply comment-only caller-name updates in `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/outputLotEventEditor/view.json` (comments naming `components/lotOperationEditor` as caller → Receive Material; no behavioural string changes; revert this task if Designer export churns unrelated lines)
- [ ] T028 Delete `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor` directory (`view.json`, `resource.json`, `thumbnail.png`) only after T011/T012/T016/T017/T021–T023 pass, per research R6
- [ ] T029 Re-run `specs/016-inline-output-lots/quickstart.md` Step 1 in full (JSON validity, single-handler assertion, `components/lotOperationEditor` absent, no project-wide references to the removed path) and run V13 removal regression (Schedule/Pending Transfers/vendor screens smoke-check plus any prior-spec remainder scenarios); record in `specs/016-inline-output-lots/evidence/us3-review-confirm.md`
- [ ] T030 Final scope guard: `git diff --stat` shows only `training/receiveMaterial/view.json` (+ `resource.json`), optional comment-only `components/outputLotEventEditor/view.json`, `components/lotOperationEditor` deletion, and `specs/016-inline-output-lots/`; `git diff --name-only -- services/ignition/projects/kanoaAPP services/ignition/projects/KANOA_SCRIPTS` is empty; record in `specs/016-inline-output-lots/evidence/us3-review-confirm.md`
- [ ] T031 Complete the evidence set (`specs/016-inline-output-lots/evidence/baseline.md`, `us1-create-lot.md`, `us2-maintain-lots.md`, `us3-review-confirm.md`) with a V1–V13 pass/fail table mapped to SC-001…SC-006, ready to paste into the PR Testing section (Constitution Principle V)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — T002 is parallelizable with T001; T003 (same evidence file) follows T002.
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories. T004→T005→T006→T007→T008 are sequential edits to the same file; T009→T010 follow.
- **User Stories (Phases 3–5)**: Depend on Foundational completion. US2's button adaptations (T018) and US3's audits (T024–T026) touch the same file as US1, so execute sequentially P1 → P2 → P3 regardless of staffing; verification tasks (T011/T012, T016/T017, T021–T023) run after their story's implementation tasks.
- **Polish (Phase 6)**: Depends on all user-story verifications passing. T027 (different file) may run in parallel with Phases 3–5; T028 is gated on T011/T012/T016/T017/T021–T023; T029–T031 follow T028.

### User Story Dependencies

- **User Story 1 (P1)**: After Foundational — no dependencies on other stories. **MVP**.
- **User Story 2 (P2)**: After Foundational; builds on US1's handler/save path (T008) but its button adaptations and V4–V7 tests are independently verifiable.
- **User Story 3 (P3)**: After Foundational; no new behaviour — audits + regression verification (V8–V12) against US1/US2 outcomes.

### Within Each User Story

- Implementation tasks before that story's verification tasks (tests here are manual Gateway scenarios, run against the implemented transplant).
- Story checkpoint (all its V-scenarios pass) before moving to the next priority.

### Parallel Opportunities

- T002 can run in parallel with T001 (read-only baseline vs. approval check).
- T027 (comment-only OLE edits, different file) can run in parallel with Phases 3–5.
- Evidence files are per-story (`us1-*.md`, `us2-*.md`, `us3-*.md`), so verification recording parallelises across stories once each story's scenarios pass.
- All other tasks edit the single RM view file and are therefore sequential.

---

## Parallel Example: User Story 1

```bash
# While US1 implementation (T013–T015) runs in RM view.json:
Task: "T002 [P] Capture baseline in specs/016-inline-output-lots/evidence/baseline.md"   # Phase 1
Task: "T027 [P] Comment-only caller-name updates in components/outputLotEventEditor/view.json"  # Polish, different file
# US1 verification tasks T011/T012 write only to evidence/us1-create-lot.md and run after T013–T015.
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories; includes the atomic embedding removal)
3. Complete Phase 3: User Story 1 (T013–T015, then T011/T012 verification)
4. **STOP and VALIDATE**: V1–V3 pass with evidence in `evidence/us1-create-lot.md`

### Incremental Delivery

1. Setup + Foundational → Foundation ready (single handler, inline skeleton loads)
2. Add US1 → V1–V3 pass → MVP (create lot works inline)
3. Add US2 → V4–V7 pass (earlier lots maintained)
4. Add US3 → V8–V12 pass (review/confirm unchanged)
5. Polish → delete `components/lotOperationEditor`, V13 + final scope guard, evidence complete

---

## Notes

- Tasks marked `[P]` = different files, no dependencies
- The `[Story]` label maps a task to its specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing — N/A here: verification tasks run against the implemented transplant (manual scenarios, not TDD); record any failing scenario as a defect before proceeding to the next phase
- Commit after each task or logical group; keep Designer exports (`resource.json`) with the view edits
- Stop at any checkpoint to validate the story independently
- Avoid: vague tasks, same-file parallel edits, keeping a second live `sendOutputLotEvent` handler at any point
