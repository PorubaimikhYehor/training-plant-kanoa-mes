# Evidence: US2 — Maintain lots received earlier

**Tasks**: T016/T017 (verification) — **PENDING MANUAL RUN** · Implementation/audit tasks T018–T020 done statically (below)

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
