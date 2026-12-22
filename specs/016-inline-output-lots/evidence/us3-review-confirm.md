# Evidence: US3 — Review mode and receipt confirmation unchanged (+ Polish status)

**Tasks**: T021–T023 (verification) — **PENDING MANUAL RUN** · Audit tasks T024–T026 done statically (below) · Polish T028–T031 pending gate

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
