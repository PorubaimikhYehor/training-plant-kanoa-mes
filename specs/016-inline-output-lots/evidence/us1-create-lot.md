# Evidence: US1 — Receive lots directly on the page (create)

**Tasks**: T011/T012 (verification) — **PENDING MANUAL RUN** · Implementation tasks T013–T015 audited statically (below)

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
