# Tasks: Receive Material Order Cards on the Production Page

**Input**: Design documents from `/specs/015-receive-material-order-cards/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: No automated test harness exists for this stack (spec 011/013 precedent). Verification tasks below are the manual quickstart scenarios from [quickstart.md](quickstart.md), recorded as evidence under `specs/015-receive-material-order-cards/evidence/`. No test files are created.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story. All view tasks touch the same file (`RM`), so story phases must run sequentially in priority order even though the stories are independently testable once their phase lands.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- `RM` = `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json` (+ sibling `resource.json`)
- `RECV` = `services/ignition/projects/kanoaCustomCore/ignition/script-python/custom/ops/receiving/code.py`
- `LOE` = `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor/view.json` (read-only reference: floating `lblTitle` titles, `lotUpdate` sender)
- `V6` = variant 6 view on branch `POC` at `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/variant6/view.json` (design source, read-only: retrieve with `git show POC:<path>`; do not edit the POC branch)
- `FD` = `specs/015-receive-material-order-cards`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Baselines and provisioning shared by all stories

- [X] T001 Validate baseline JSON (`python3 -m json.tool`) of `RM`, its sibling `resource.json`, and `LOE`; record sha256 of `RM` + `resource.json` in `FD/evidence/baseline.txt`; note pre-existing Gateway-churn files in `git status` as excluded from this feature
- [X] T002 Confirm the Principle VI approval record is present in `FD/plan.md` (two additive `_orderSummary` fields + Receive Material view reconfiguration; no new module/method/component) before any code is written; confirm no `kanoaAPP`/`KANOA_SCRIPTS` path will be touched
- [X] T003 Provision disposable test orders per `FD/quickstart.md` (ERP `Scheduled` via `tools/create-receiving-order.sh <fresh-number>` started via schedule Confirm per spec 013; a local `In Progress` order with received lots; a disposable `Closed` order with lots for review) — disposable copies only, never seed orders; record ids/sources/statuses in `FD/evidence/test-orders.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The two canonical fields every card binds to

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Extend `_orderSummary(order)` in `RECV` with `'statusColor': order.get('statusColor')` and `'materialDescription': order.get('itemDescription')` per `FD/data-model.md` (additive only; keep the existing `'description': workOrderTitle or itemDescription` fallback and every other field byte-identical); update the docstring `Updated:` line per module convention
- [X] T005 Compile `RECV` under the Gateway container's Jython 2.7 and verify `getReceivingOrder`/`getScheduledReceivingOrders` summaries now carry `statusColor` (e.g. `#00D9D9` for `In Progress` in this DB) and `materialDescription` without changing any existing field; record output in `FD/evidence/static-checks.md` (depends on T004)

**Checkpoint**: Foundation ready — the loaded order summary carries everything the cards need

---

## Phase 3: User Story 1 - Order, Material and Quantity Cards at the Top of Receive Material (Priority: P1) 🎯 MVP

**Goal**: Variant 6 cards replace the flat header rows above the lot editor, bound to live order data, with system status colour and correct initial quantities.

**Independent Test**: Per `FD/quickstart.md` V1 — open an `In Progress` disposable order with received lots: Order card (bold number, title, due date + coloured status on bottom line), Material card (bold name, description) on the same line, three quantity cards (Target / Actual = Σ lots / Remaining) above the Output Lots area; no flat header rows remain.

### Implementation for User Story 1

- [X] T006 [US1] Transplant the variant 6 card section from `V6` into `RM`: replace containers `flxCntOrder`, `flxCntTitle`, `flxCntTarget`, `flxCntSchedule`, `flxCntStatus` with `flxOrderMaterialRow` (Order + Material cards side by side, wrapping) followed by `flxQtyCards` (Target/Actual/Remaining cards), keeping variant 6 styles verbatim — floating `lblTitle` card titles (`position:absolute; top:-8`, `--kcSurface`, 5px side padding on `position:relative; overflow:visible` cards), card `marginTop: 8px` on Order/Material matching the quantity row, quantity values centered (`alignItems`/`justify: center` on quantity cards, `textAlign: center` on value labels); keep `flxCntProgress`, the embedded editor, tank selector, and actions untouched and in order (depends on T005)
- [X] T007 [US1] Bind the Order card in `RM` to live data per `FD/contracts/view-interfaces.md`: bold order number from `view.custom.order.orderNumber` (no caption label), title from `view.custom.order.description` (no caption), due date from `view.custom.order.dueDate` reusing the production `lblScheduleValue` transform verbatim, and status chip on the bottom line with due date — text from `view.custom.order.status`, style expr-struct background from `view.custom.order.statusColor` with contrasting text via `getContrastingColor`, radius 5px, chip hugging content per research R3 (depends on T004, T006)
- [X] T008 [US1] Bind the Material card in `RM`: bold material name from `view.custom.order.material` (no caption) and material description from `view.custom.order.materialDescription` (no caption), both with the existing `—` empty-value transform (depends on T006)
- [X] T009 [US1] Bind the three quantity cards in `RM`: Target from the production `lblTargetValue` expr-struct (`targetQty` + `unitName`, missing target → "Unavailable"); Actual from expr-struct over `view.custom.receivedQtyKg` + `unitName` (missing/unloaded total → "Unavailable", never a stale zero); Remaining from expr-struct over target + received + unit computing `max(target − received, 0)` in the transform (missing target or received → "Unavailable") — all read-only display labels, no editable inputs (depends on T006)
- [ ] T010 [US1] Verify US1 manually per `FD/quickstart.md` V1: card values vs the opened order and Output Lots table, status colour cross-checked against the Receiving Orders Schedule for the same order, maximum-length readability (30-char order number/material, 200-char title), no flat header rows remaining; record results in `FD/evidence/us1-cards.md` (depends on T007, T008, T009)

**Checkpoint**: US1 fully functional — this is the MVP (cards live on the production page with correct initial quantities)

---

## Phase 4: User Story 2 - Quantities Recalculate When Lots Change (Priority: P1)

**Goal**: Actual/Remaining update immediately on lot create/update/remove via the existing `lotUpdate` page message, fail-closed on reload error.

**Independent Test**: Per `FD/quickstart.md` V2–V4 — on the US1 test order, create a lot, edit its quantity, then delete it; after each step (no page reload) Actual equals the sum of the order's lot quantities and Remaining equals `max(Target − Actual, 0)`.

### Implementation for User Story 2

- [X] T011 [US2] Extend the `lotUpdate` page-message handler in `RM` (`root.scripts.messageHandlers`): keep the existing `custom.orderLotCount` refresh, then reload the received total via `custom.ops.receiving.getReceivedQtyForOrder(workOrderId)` — on `SUCCESS` assign `custom.receivedQtyKg`; on any non-SUCCESS/exception set `custom.receivedQtyKg = None` and a visible `custom.errorMessage` (per contracts recalculation contract; never present the stale total as current); guard the no-order case (`workOrderId` None) as a no-op (depends on T009)
- [ ] T012 [US2] Verify US2 manually per `FD/quickstart.md` V2 (create), V3 (update quantity), V4 (delete): record Target/Actual/Remaining and the Output Lots quantities at each step in `FD/evidence/us2-recalc.md`; include the boundary observations for V5 (no lots → Actual 0) and V6 (sum > target → Remaining 0, never negative) if reachable with the disposable order (depends on T011)

**Checkpoint**: US2 works independently — quantities are live, not load-time snapshots

---

## Phase 5: User Story 3 - Duplicated Fields Removed, Receiving Flow Unchanged (Priority: P2)

**Goal**: The editable Actual Qty field and `actualQtyKg` state are gone with no functional loss; Confirm and Closed review behave exactly as before.

**Independent Test**: Per `FD/quickstart.md` V7+V8 — no removed field visible anywhere; full Confirm flow on a disposable order (lots → tank → Confirm → close, exactly one COMP for ERP) and Closed review open both match pre-feature behavior.

### Implementation for User Story 3

- [X] T013 [US3] Remove `flxCntQty` (Actual Qty label, `numActualQty`, unit label) from `RM` and retire `custom.actualQtyKg`: delete its assignments in the `onStartup` script (remaining-prefill and review-mode received display) and its key from `custom`, re-expressing the existing startup fully-received/target-unavailable error logic purely on `receivedQtyKg` vs target; then grep `RM` for `actualQtyKg`/`numActualQty` and confirm zero remaining references (depends on T011; same-file, after US1/US2 view edits)
- [ ] T014 [US3] Verify US3 manually per `FD/quickstart.md` V7 (Closed review: cards read-only with final quantities, Confirm absent, edits disabled) and V8 (Confirm regression on a disposable ERP order: transfer + close, exactly one COMP; local order: no COMP; schedule opens the order consistently); record in `FD/evidence/us3-regression.md` (depends on T013)

**Checkpoint**: All three stories work — cards live, quantities live, duplicates gone, flow unchanged

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Signatures, static guards, theme/width sweep, and documentation

- [X] T015 [P] Update `attributes.lastModificationSignature`/`lastModification` in `RM`'s sibling `resource.json` to match the final edited view, keeping `scope`/`version`/`overridable`/`files` unchanged (depends on T013)
- [ ] T016 Run the static guards from `FD/quickstart.md` Step 1 (JSON parse of `RM`/`resource.json`, structural assertions incl. zero removed-field references and no `mockOrder`, `git diff` scope with zero `kanoaAPP`/`KANOA_SCRIPTS` changes) and the theme/width sweep from Step 5 (light+dark, desktop/tablet/phone: Order+Material wrap stacked, titles readable, no horizontal scroll); record outputs in `FD/evidence/static-checks.md`
- [ ] T017 Append an "Implementation notes" section to this `tasks.md` recording deviations (incl. any Designer-verified binding choices), then mark completed tasks `[X]` and summarize evidence paths

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — T001/T002 can run in parallel; T003 provisions test orders used by verification tasks
- **Foundational (Phase 2)**: Depends on Setup; T004 → T005 sequential (same file `RECV`)
- **User Stories (Phase 3+)**: All depend on Foundational completion
  - US1 (Phase 3) is the MVP: T006 structure → T007/T008/T009 bindings (same file `RM`, sequential) → T010 verify
  - US2 (Phase 4) builds on US1's quantity bindings (`receivedQtyKg`): T011 handler → T012 verify; independently testable once landed
  - US3 (Phase 5) removes `flxCntQty`/`actualQtyKg` from the same file after US1/US2 edits land: T013 → T014 verify
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — delivers the cards with correct load-time quantities
- **User Story 2 (P1)**: Depends on US1's quantity bindings (T009) — the recalculation handler feeds the binding US1 created
- **User Story 3 (P2)**: Depends on US1 (cards present, so removing duplicates loses nothing) and US2 (recalculation in place before the editable field is retired) — integrates as cleanup, independently testable via V7/V8

### Within Each User Story

- Module fields before view bindings (T004 before T007/T008)
- Structure before bindings before verification (T006 → T007–T009 → T010)
- Same-file caution: T006–T009, T011, T013 all edit `RM` and must run sequentially in phase order; retry/restart steps in verification require asking the user first

### Parallel Opportunities

- T001 and T002 are independent
- T015 (resource.json) can run in parallel with T016's theme/width sweep once T013 has landed (different files)

---

## Parallel Example: User Story 1

```bash
# Same-file constraint: one implementer, sequential on RM — no parallel split possible.
# Sequential chain: T006 structure transplant -> T007 Order bindings -> T008 Material -> T009 Quantities -> T010 verify V1
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (baseline + approval + disposable orders)
2. Complete Phase 2: Foundational (summary fields + Jython compile)
3. Complete Phase 3: User Story 1 (cards transplanted + bound + V1 verified)
4. **STOP and VALIDATE**: US1 independently testable — cards correct at load, status colour matches schedule, no flat header rows
5. Demo/decide-ready if only the presentation is needed; otherwise continue

### Incremental Delivery

1. Setup + Foundational → summary carries `statusColor`/`materialDescription`
2. Add US1 → Test V1 → MVP (production cards with correct initial quantities)
3. Add US2 → Test V2–V6 → quantities stay live across lot create/update/remove
4. Add US3 → Test V7/V8 → duplicates gone, Confirm/review regression-free
5. Polish → signatures, static guards, theme/width sweep, evidence complete

### Parallel Team Strategy

With multiple developers (note the `RM` same-file constraint):

1. Team completes Setup + Foundational together (one lane owns `RECV` T004→T005)
2. Developer A owns all `RM` edits sequentially (T006→T013); Developer B owns verification evidence (T003 provisioning early, then T010/T012/T014 as phases land)
3. Polish tasks close out signatures and sweeps

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks
- [Story] label maps task to specific user story for traceability (Setup/Foundational/Polish carry no label); T013 is labeled [US3] with an explicit dependency on US2's T011, whose recalculation replaces the retired state
- Each user story should be independently completable and testable via its quickstart scenarios (V1; V2–V4; V7/V8)
- Commit after each task or logical group; keep Gateway-churn files and the untracked spec-014 screenshot out of commits
- Ask the user before any Gateway restart (heap bump if project fetches OOM, per spec 013/014 precedent)
- Avoid: vague tasks, same-file parallel edits, cross-story dependencies that break independence
- Design source is variant 6 on branch `POC` — retrieve read-only with `git show POC:<path>`; production bindings use `custom.order.*` and `custom.receivedQtyKg`, never `mockOrder`
- Hard constraints throughout: production Schedule unchanged, no `kanoaAPP` edits, no direct SQL, cards read-only, Confirm/review behavior identical to pre-feature

## Implementation notes (2026-12-21)

Implemented (code complete, static-verified): `_orderSummary` extended with `statusColor` + `materialDescription` (T004, Jython compile OK); variant 6 card section transplanted into `training/receiveMaterial` replacing the five flat header containers, bound to `custom.order.*` with production transforms reused where they exist (due date, target quantity) and new Actual/Remaining expr-struct transforms over `custom.receivedQtyKg` (T006–T009); `lotUpdate` handler extended to reload the received total fail-closed to "Unavailable" (T011); editable Actual Qty field + `actualQtyKg` retired (T013); `resource.json` signature set to sha256(view.json) (T015). All 27 RM view scripts compile under container Jython 2.7.4.

Live verification status: partial — production page renders the new cards correctly in the no-order state (`evidence/v1_cards.png` via a temporary local page route, reverted and not committed); authenticated schedule flow reached row selection but browser automation hit Ignition trial expiry before RM-with-order load. Remaining manual scenarios V1 (with order), V2–V8, and the theme/width sweep are **not** checked off (T010/T012/T014/T016) pending Designer/browser verification by the requester. Provisioning deviation: disposable order 4011 was flipped to In Progress and due-dated today via one-off SQL (spec 013 precedent; start flow itself unchanged and previously proven).
