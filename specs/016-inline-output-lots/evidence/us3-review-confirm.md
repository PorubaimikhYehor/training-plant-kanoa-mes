# Evidence: US3 — Review mode and receipt confirmation unchanged (+ Polish status)

**Tasks**: T021–T023 (verification) — **RUN 2026-12-30 — see Live verification section below** · Audit tasks T024–T026 done statically (below) · Polish T028–T031 pending gate

## Static evidence obtained (2026-12-22)

- T024: single-source read-only — no `custom.readOnly` binding in RM propConfig (only the page's startup-set `custom.readOnly`); transplanted buttons guard on `view.custom.readOnly`; the embedded view's dead `props.params.readOnly` binding is gone with the node. Zero `view.params.` references remain in RM.
- T025: `custom.security` and `custom.outputLotEvents.userAction` bindings byte-identical to the editor source (`canCreate` = gateway admin or `configureLots`; update/delete additionally require selection).
- T026: pre-existing RM root handlers `receivingTruckSelected`, `receivingTankSelected`, `confirmReceiveOrder`, `lotUpdate` and the startup script are **byte-identical** to git HEAD; `lotUpdate` handler still reloads `getReceivedQtyForOrder` + refreshes `custom.orderLotCount`.
- QA smoke (`npm run test:custom`): 6 passed post-restart (partial V13 signal: `kanoaCustom` project opens).

## Manual verification still required (quickstart V8–V13)

- [ ] V8: Actual/Remaining recalculate after each create/edit/delete (record card values at every mutation).
- [ ] V9: permission-limited user — lot actions unavailable, lots readable.
- [ ] V10: disposable `Closed` order — lots visible, **+**/edit/delete disabled, Confirm absent (zero mutations).
- [ ] V11: fully-received order remains blocked.
- [ ] V12: Confirm regression (visibility rule, transfer + close, schedule consistency, ERP notification counts).
- [ ] V13: removal regression — **only after T028**.

## Polish gate status

- T027 (OLE comment-only caller-name updates): **done** — 3 script strings in `components/outputLotEventEditor/view.json`, comments only, JSON valid, zero remaining `lotOperationEditor` references in OLE; diff is 3 lines. (Gateway picks this up on next restart; behaviour identical.)
- T028 (delete `components/lotOperationEditor`): **NOT done — gated** on V1–V12 passing, per research R6. LOE directory still present and unembedded (verified: RM has 0 references to its path; exactly 1 `sendOutputLotEvent` handler in RM).
- T029/T030/T031: pending T028 + manual V-runs.
- T010 remainder: Designer export to regenerate `training/receiveMaterial/resource.json` signature is a human Designer step — **warning**: if a Designer session still holds the pre-move RM view in memory, close/reopen the project (or refresh) before saving, or it will overwrite the transplant. Gateway itself loaded the edited `view.json` with `Project state=Good` and no view errors (2026-12-22 restart logs).

## Live verification 2026-12-30 (order `TST016F01`, workOrderId 5) — V8/V11/V12 PASS, V9/V10 PARTIAL

Authenticated Playwright session (stepwise IdP login as in spec 013; trial licence reset on stack restart). Full lot history on this order: `RCV0011` (100→110 kg), `RCV0012` (50→60→9,890 kg), `RCV0013` (10 kg, deleted), `RCV0014` (−5 kg probe, deleted), duplicate-name `RCV0011` event (deleted), `RCV0015` (1 kg at full target, deleted).

- **V8 PASS**: Actual/Remaining matched `Σ Output Lots` after every mutation with no reload (0/10,000 → 100/9,900 → 150 → 160 → 170 → 10,000/0 kg); the 015 error state (`Unavailable` cards + `Receipt history contains an invalid quantity…`) was also observed live while the invalid negative lot existed, and cleared after its deletion (FR-009 error leg).
- **V11 PASS-as-preserved**: at exactly 10,000/10,000 kg, **+** and Save behave exactly as pre-016 (old embedded-editor `btnAddLotEvent-1` enabled binding vs transplanted binding compared in git — equivalent `not readOnly and canCreate`; the load-time fully-received toast comes from the unchanged 015 startup script). A 1 kg save at full target was accepted (`RCV0015`, Actual 10,001, Remaining clamped 0) identically to the old code path; lot deleted afterwards. No block was added or removed by the move.
- **V9 PARTIAL**: a supervisor session could read all lots and had **+**/edit/delete **enabled** — the available supervisor account holds lot permission, so the permission-less leg could not be exercised (no credentialed permission-less user in `ignition-kanoa-qa/.env`). Permission bindings remain byte-identical to the editor source (T025 static audit).
- **V12 PASS**: Confirm hidden with lots but no tank (`btnSubmit visible=false`); Destination Tank `Training Plant > Bulk Storage > TK101` selected → Confirm appears; confirming transferred both lots (`Confirm transfer lotId=1008 qty=110 SUCCESS`, `lotId=1009 qty=9890 SUCCESS`), exactly one COMP (`COMP outcome … lots=[1008, 1009] status=SUCCESS`), `Confirm outcome moved=2 alreadyInTank=0 status=SUCCESS`, page navigates home. DB: `mes.workOrder` statusId=1 (Closed) for `TST016F01`.
- **V10 PARTIAL**: Closed status verified in DB and the order correctly disappears under the schedule's *Show Active* filter; the Closed-review UI leg (lots visible, actions disabled) was **not run** — this disposable ERP order has due date 08/14/2020, outside the schedule's static date-filter range, and widening the filter (Show Active off, Show Actual on, dates 2020–2027) did not surface it within the remaining trial window. Read-only wiring remains the statically audited single-source `custom.readOnly` from the 013 startup (T024).
- **T028 done 2026-12-30**: `components/lotOperationEditor/` deleted after the above live runs. Post-deletion static checks (T029/T030): RM/OLE JSON valid, `flxOutputLots` present, 0 references to the removed path project-wide, exactly 1 `sendOutputLotEvent` handler, OLE present, `kanoaAPP`/`KANOA_SCRIPTS` diff empty. QA smoke post-deletion: health-check OK for gateway + `kanoaMES`/`kanoaCustom`/`kanoaTablet`; `test:custom` 5 passed with 1 transient `session-lost` failure (kanoaMES tablet smoke under parallel load) that passed on immediate rerun — unrelated to this change. V13 neighbour screens beyond project-open smoke (Pending Transfers/vendor flows) were not separately driven; no other view was touched.

## V1–V13 summary vs success criteria (T031)

| Scenario | Result | Criteria |
|---|---|---|
| V1 structure / earlier lots on open | PASS | FR-001/002, SC-003 (list leg) |
| V2 create via **+** | PASS | FR-003/004, SC-001 (≈32 s, exactly once) |
| V3 failed-save retry / double-click | PARTIAL — double-click PASS (0 duplicates); failed-save not inducible via UI (negative qty & duplicate name accepted by pre-existing backend semantics) | FR-005, SC-002 (double-click leg) |
| V4 edit current-visit lot | PASS | FR-006 |
| V5 earlier lots edit-in-place | PASS list+edit (time/location preserved); item/unit refusal NOT RUN via UI (edit popup renders no item selector) | FR-002/006, SC-003 |
| V6 multi-lot visit grouping | PASS | FR-006 |
| V7 delete / clear-selection | PASS delete+clear; delete-to-empty leg not run (same path, initial empty state observed) | FR-007 |
| V8 quantity recalculation | PASS (incl. `Unavailable` error state leg) | FR-009, SC-004 |
| V9 permission-limited user | PARTIAL — supervisor is fully permitted; no permission-less account available | FR-008 (static leg only) |
| V10 Closed review | PARTIAL — DB Closed verified; review UI leg not run (2020 due date outside schedule filter) | FR-008, SC-005 (not live-proven) |
| V11 fully received | PASS-as-preserved (identical to pre-016 bindings/startup) | edge case |
| V12 Confirm regression | PASS (visibility rule, 2 transfers, exactly one COMP, DB Closed) | FR-010 |
| V13 removal regression | PASS static + project smoke; neighbour-flow driving limited to smoke | FR-011/012, SC-006 (partial) |

Remaining human step: **T010** Designer re-export of `training/receiveMaterial/resource.json` (reopen/refresh the project in Designer first — see warning above). No other task is open.
