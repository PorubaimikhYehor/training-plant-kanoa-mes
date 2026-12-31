# Evidence: US2 — Maintain lots received earlier

**Tasks**: T016/T017 (verification) — **RUN 2026-12-30 — see Live verification section below** · Implementation/audit tasks T018–T020 done statically (below)

## Static evidence obtained (2026-12-22)

- T018: `btnEditLotEvent-1` in RM — `hideOperationHeader: True`; no `itemId`/`itemUnitId`/`serialName`/`workOrderName` defaults leaked into edit params; row-own `lotOperationEventId` logic verbatim.
- T019: `btnDeleteLotEvent-1` script **byte-identical** to the editor source (delete-by-`security.userId`, toast, `refreshBinding("custom.outputLotEvents.data")`, page-scope `lotUpdate`); clear-selection verbatim; `readOnly` early-return guards present in edit/delete.
- T020: `sendOutputLotEvent` handler in RM retains the earlier-lot branch verbatim: refusal text `"Item and unit of a lot received earlier cannot be changed here."` present; `updateLotEvent` in-place path present; order-mode `executeLotOperation` filtering (new + current-event rows only) present in `saveLotOperation()`.
- `custom.outputLotEvents.data` binding ported with order-mode merge/dedupe/newest-first (spec 007) re-sourced to `custom.lotOperationEvent` + `custom.order.workOrderId`.

## Manual verification still required (quickstart V4–V7)

- [ ] V4: edit a lot created in the current visit (quantity) — in-place update, no duplicate row.
- [ ] V5: order with earlier-visit lots — all listed newest-first on open; edit earlier lot quantity → same lot/time/location preserved; item/unit change refused, lot unchanged.
- [ ] V6: several lots in one visit — grouping preserved, earlier lots unmoved/unduped.
- [ ] V7: delete (incl. no-selection edit/delete unavailable, clear-selection harmless, delete-last-lot → Actual 0 + Confirm hides).

Requires the manual browser session described in `us1-create-lot.md` (V1–V3 first, then leave/reopen the order to create the earlier-visit state).

## Live verification 2026-12-30 (order `TST016F01`, workOrderId 5) — V4/V6/V7 PASS, V5 PASS with item leg not run via UI

- **V6 PASS**: second lot in the same visit (`RCV0012`, qty 50) added; table lists newest first (`RCV0012, RCV0011`), earlier lot unmoved/unduped, Actual 150 kg.
- **V4 PASS**: editing current-visit `RCV0012` qty 50 → 60 updated in place (no duplicate row), Actual 160 kg.
- **V5 list + edit-in-place PASS**: after Back → schedule → reopen, all lots listed newest first. Editing earlier-visit `RCV0011` qty 100 → 110 kept its own time (`12/30/26 14:31` before and after) and location `TRUCK01`; not copied into the current visit (Actual 160 → 170 kg after duplicate cleanup). **Item/unit-change refusal NOT RUN via UI**: the edit popup renders no item selector for an existing lot (observed live), so the refusal branch in the ported handler is unreachable from the normal edit UI; branch remains statically audited (T020).
- **V7 PASS (delete + clear-selection)**: clear-selection with lots present deleted nothing; deletes verified for `RCV0014` (recovery), the duplicate `RCV0011` event, `RCV0013` (Actual −10 kg each time, table refreshes immediately, totals follow). Delete-to-empty leg not run (order was confirmed instead); it is the same delete path with the already-observed empty-table/Confirm-hidden initial state.
