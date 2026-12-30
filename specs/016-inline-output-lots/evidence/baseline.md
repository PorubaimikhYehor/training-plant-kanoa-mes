# Evidence: Baseline (016 Setup)

**Date**: 2026-12-22 · **Tasks**: T001–T003, T009 (pre-deletion assertions recorded here per tasks.md)

## T001 — Approval/scope confirmed

Principle VI approval recorded in `specs/016-inline-output-lots/plan.md` (Constitution Check): user chose A1 verbatim move with `components/lotOperationEditor` removal on 2026-12-22 and directed Spec Kit execution. Scope: only `kanoaCustomCore` views; no `kanoaAPP`/`KANOA_SCRIPTS` touch.

## T002 — Baseline captures (pre-change)

- Sole consumer of the embedded editor:
  `grep -rn '"path": "components/lotOperationEditor"' services/ignition/projects/kanoaCustomCore --include="view.json"`
  → exactly one hit: `training/receiveMaterial/view.json:874` (`"path": "components/lotOperationEditor"`).
- JSON validity (`python3 -m json.tool`): OK for `training/receiveMaterial/view.json`, `components/outputLotEventEditor/view.json`, `components/lotOperationEditor/view.json`.
- Scope guard: `git diff --name-only -- services/ignition/projects/kanoaAPP services/ignition/projects/KANOA_SCRIPTS` → **empty** (expected).
- Pre-existing unrelated dirty files at baseline (Gateway-generated, NOT created by 016 — excluded from the 016 scope guard in T030):
  - `services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/custom-namespace/ERP Receiving Confirmations/resource.json`
  - `services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/custom-namespace/ERP Receiving Orders/resource.json`
  - `services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/server/Chariot SCADA/config.json` + `resource.json`
  - `services/ignition/config/resources/core/ignition/tag-provider/MQTT Engine/config.json` + `resource.json`
  - `services/ignition/config/resources/core/ignition/tag-provider/kanoaMES/config.json` + `resource.json`
  - `services/ignition/config/resources/core/ignition/translations/resource.json`
  - `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/session-props/props.json` + `resource.json`

## T003 — Disposable orders

- Stack probe: Gateway on `:8088` responding (HTTP 302); containers `training-plant-kanoa-mes_db_1` (healthy), `_mosquitto_1`, `_kanoa_1`, `ignition-designer` Up.
- ERP disposable order published via `tools/create-receiving-order.sh TST016R01` (see us1 evidence for resulting order number/status as seen on the schedule).
- Earlier-visit-lots order and disposable `Closed` order: prepared during verification steps V5/V10 respectively by acting on disposable orders through the UI (recorded in us2/us3 evidence); seed orders are not used.

## T009 — Post-transplant static assertions (2026-12-22)

- `python3 -m json.tool` on edited RM: OK.
- RM root children: `flxOutputLots` at index 3 (former `EmbeddedView` position); 0 references to `components/lotOperationEditor` in RM; exactly 1 `"messageType": "sendOutputLotEvent"` handler; 0 `view.params.` references.
- RM handlers: receivingTruckSelected, receivingTankSelected, confirmReceiveOrder, lotUpdate (all byte-identical to HEAD) + sendOutputLotEvent (new, ported); customMethods: saveLotOperation.
- Subtree diff vs editor source contains only the planned adaptations (Add/Edit params, tooltip/enabled simplifications, position basis).

## T010 — Gateway load (partial: Designer export pending)

- `podman restart` blocked by exited `db-init` dependency; used stop/start of `training-plant-kanoa-mes_kanoa_1`.
- Restart logs: `Gateway started in 16 seconds`, `Project state=Good`, no `receiveMaterial`/view-load errors.
- **Pending human step**: Designer export to regenerate `training/receiveMaterial/resource.json` (signature). Do not save from a stale Designer session holding the pre-move view — reopen/refresh the project first (see us3 evidence).

- **2026-12-30 update**: stack restarted (trial reset, `Project state=Good`); disposable order `TST016F01` (workOrderId 5) created via ERP MQTT and used for all V-runs (see us1/us2/us3 live sections); it ended **Closed** via the V12 Confirm leg. T003 satisfied by this order. T010 gateway-load leg re-verified (no view errors); Designer `resource.json` re-export remains the one pending human step. T028–T031 completed 2026-12-30 (see us3 evidence).
