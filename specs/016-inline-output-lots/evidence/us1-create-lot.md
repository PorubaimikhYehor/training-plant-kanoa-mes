# Evidence: US1 — Receive lots directly on the page (create)

**Tasks**: T011/T012 (verification) — **RUN 2026-12-30 — see Live verification section below** · Implementation tasks T013–T015 audited statically (below)

## Static/runtime evidence obtained (2026-12-22)

- Transplant applied in `training/receiveMaterial/view.json` (T004–T008): inline `flxOutputLots`, ported bindings/scripts; `python3 -m json.tool` OK.
- `btnAddLotEvent-1` audit: popup params built from `view.custom.order` (`workOrderId`, `itemId`, `itemUnitId`, `orderNumber` via `order.get(...)`), `serialName: 'RCV'`, `hideOperationHeader: True`; `lotId` only-if-table-empty logic verbatim.
- Tooltip transform constant `'Add Output Lot Event'`; enabled struct `{readOnly, userAction}` → `canCreate` (T014).
- Table bindings audit (T015): `props.data` → `view.custom.outputLotEvents.data`; selection bidirectional to `custom.outputLotEvents.selection.*`.
- Gateway restart (kanoa container stop/start; `podman restart` blocked by exited `db-init` dependency): `Gateway started in 16 seconds`, `Project state=Good`, no `receiveMaterial`/view-load errors in logs.
- Disposable ERP order published: `TST016R01` → Gateway log `Inbound outcome workOrderName=TST016R01 workOrderId=4012 created=True duplicate=False status=SUCCESS`.
- QA harness smoke (`npm run test:custom`): **6 passed** — projects including `kanoaCustom` open authenticated sessions post-restart.

## Manual verification still required (quickstart V1–V3)

Browser exploration was attempted and stopped for documented reasons: the QA harness session is established as guest/View-Only, `kanoaCustom` page-config routes only `/`, and training views are reached via in-app navigation (not URL) — the same manual path used in specs 005/013/015 evidence. Trial license was also ticking (~20 min remaining at exploration).

- [ ] V1: Schedule → start `TST016R01` (or another disposable order) → Receive Material: inline Output Lots columns, no editor chrome, earlier lots listed (none expected on this fresh order).
- [ ] V2: **+** defaults (order item/unit, RCV preview, order number) → save valid lot → row appears exactly once, no reload; record timing.
- [ ] V3: failed save keeps popup open with values; corrected retry + double-click → exactly one lot.

**Gate status**: US1 implementation is in place; LOE deletion (T028) remains blocked until V1–V13 pass.

## Live verification 2026-12-30 (authenticated Playwright session, admin) — V1/V2 PASS, V3 PARTIAL

Stack restarted (trial reset, `Project state=Good`, no `receiveMaterial` errors). Disposable ERP order `TST016F01` published via `tools/create-receiving-order.sh` → `Inbound outcome workOrderId=5 created=True status=SUCCESS`. Started from schedule (`Start outcome transitioned=True accessMode=edit strtStatus=SENT`, exactly one STRT).

- **V1 PASS**: Receive Material opens with inline Output Lots (columns Lot #/Item/Qty/UOM/Lot State/Location/Time), no operation selector/Input Lots/editor actions; order/material cards (Sugar `R100SUG1000`), quantity cards (10,000 / 0 / 10,000 kg), Destination Tank and Back unchanged; DOM ids `flxOutputLots`, `btnAddLotEvent-1`, `table-1` present on the page. Earlier lots listed on reopen (Actual 100 kg).
- **V2 PASS**: **+** opens `components/outputLotEventEditor` with item `R100SUG1000` and order `TST016F01` preselected; serialization `Receiving` shows RCV preview `RCV0011`; Location chosen per-lot (`Training Plant > Receiving > TRUCK01`); Qty 100 saved → editor closes, row appears exactly once (`RCV0011 | R100SUG1000 | 100 | kg | OK | TRUCK01 | 12/30/26 14:31`), Actual 100 / Remaining 9,900 without reload. **+** click → Save click ≈ 32 s (< 1 min, SC-001).
- **V3 double-click leg PASS**: rapid double Save created exactly one lot (`RCV0013`, qty 10; Actual 160 → 170) — popup `saving` guard works inline.
- **V3 failed-save leg NOT INDUCED (documented)**: two attempts were *accepted* by pre-existing backend semantics, unchanged by the transplant — negative qty −5 created `RCV0014` (order then showed the 015 error state `Receipt history contains an invalid quantity…`, cards `Unavailable`; lot deleted afterwards, Actual restored to 170), and a duplicate manual lot name `RCV0011` was accepted as a second lot event on the same lot (deleted afterwards). The popup-stays-open-on-failure branch was therefore not exercised live; it remains statically audited (T020) in the ported `sendOutputLotEvent` handler.
