# Quickstart: Order Start on Confirm, STRT Notification, and Closed-Order Review

Validation guide for spec 013. Implementation steps belong in `tasks.md`; field-level contracts in
[contracts/receiveconf-strt-outbound.md](contracts/receiveconf-strt-outbound.md) and
[contracts/receiving-access-and-views.md](contracts/receiving-access-and-views.md); entities/states in
[data-model.md](data-model.md).

## Prerequisites

- Docker Compose stack running from the repository root (spec 011 MQTT setup: local broker, Cirrus
  `Chariot SCADA` connected, confirmations loopback namespace present); `.env` untracked with credentials.
- An MQTT client (`mosquitto_sub`/`mosquitto_pub` or MQTTX) for the confirmations topic.
- A Perspective session opened on `training/receivingOrdersSchedule` with a user who can see btnConfirm.
- **Ask the user before any Gateway restart** (`gwcmd.sh -r`) and before stopping the broker service;
  record approvals in `evidence/`.

## Static checks (run before/after Gateway behavior checks)

| # | Check | Expected |
|---|---|---|
| S1 | `python3 -m json.tool` on the three edited views + their `resource.json` (schedule, receiveMaterial, lotOperationEditor) | exit 0 |
| S2 | Jython 2.7 compile of edited `custom/ops/receiving/code.py` and `custom/erp/mqtt/code.py` inside the Gateway container | compiles; no syntax errors in Gateway logs after reload |
| S3 | `git diff --stat` / `git status` | touches only the five planned paths + `specs/013-*` + `README.md`; **zero** changes under `kanoaAPP/` or `KANOA_SCRIPTS/`; no gateway-churn files |
| S4 | Grep guards | `STRT` appears only in the new builder/publisher/markers and this feature's docs; `buildReceiveconf` COMP output unchanged (compare a captured COMP payload before/after the refactor) |
| S5 | Gateway logs since reload for `custom.ops.receiving` / `custom.erp.mqtt` errors | none |

## Test-data provisioning (disposable orders only — never mutate seed orders `0001`/`Rcv01`/…)

Record every created order id/number in `evidence/test-orders.md` before use.

| Needed state | How to provision |
|---|---|
| ERP `Scheduled` | `./tools/create-receiving-order.sh <fresh TST_RCV_…>` (spec 011), verify one order, source `ERP_MQTT` |
| Local `Scheduled` | Create via the schedule's existing Add/editor flow (non-ERP source) |
| `Released` (ERP or local) | Take a disposable copy and set its status via a one-off Designer/Gateway script-console call to `system.kanoa.order.updateProductionOrderField(workOrderId, 'workOrderStatusId', <Released id>, <userId>)` (manual evidence step; do not commit it), or find an existing disposable Released order |
| `In Progress` with lots | Start a disposable order via this feature's btnConfirm (V1), receive 1–2 lots via the UI, go Back |
| `Closed` with lots | Close a disposable started order via Receive Material Confirm (existing flow) |
| `Hold` / `Completed` | Disposable copy with status set as above (evidence step only) |
| Null-source inventory (assumption check) | Script-console `getProductionOrders` listing `workOrderSourceName` for the test orders; note any absent-source *receiving* orders found |

## Validation scenarios

Subscribe first (leave running for V1–V6):
`mosquitto_sub -h <broker> -u <user> -P <pass> -t training-plant/erp/receiving/confirmations -v`

### V1 — Start Scheduled ERP order (US1, SC-001/SC-002)

- Select the ERP `Scheduled` order, click btnConfirm.
- Expected: navigation to Receive Material in edit mode; header Status shows `In Progress`;
  reload (script console or reopen schedule) confirms persisted `In Progress`.
- On the confirmations topic: exactly one message with `MessageType=RECEIVECONF`, header
  `Status=STRT`, correct `RcvngOrderNum`, **zero** `ReceivingOrderItems_Row` elements, preserved
  `_Columns` blocks. Gateway log shows one STRT start/outcome with the same MessageID.
- Order metadata (script console): `mqttStrtSent` present, `mqttStrtPending` present with same MessageID.
- Re-open via btnConfirm (now `In Progress`): opens edit mode, **no** second STRT (US2).

### V2 — Start Released local order (US1, SC-001/SC-002)

- `Released`, non-ERP source. Click btnConfirm.
- Expected: status `In Progress`, edit mode, **zero** STRT messages on the topic within 75s
  (covers one retry-timer cycle).

### V3 — Resume In Progress with lots; close still publishes one COMP (US2, SC-006)

- Open the V1 order (has/creates a received lot), receive material, choose tank, confirm-close.
- Expected: exactly one `COMP` with one row per lot as in spec 011; received-lots table, due date,
  and item prefill behaved as before; `mqttCompSent` set; still no second STRT.

### V4 — Closed review-only, both entry paths (US3, SC-004)

- Via btnConfirm: open the `Closed` order → header shows `Closed`; received lots visible;
  **Confirm absent**; tank selector shows the closed-in tank but selecting another changes nothing
  (selection reverts, no error toast storm); Actual Qty disabled; editor `+`/edit/delete/save disabled
  and clicking them does nothing; Back returns to schedule. Order afterwards unchanged
  (status `Closed`, lots/quantities same, no new topic messages for 75s).
- Direct access: open `training/receiveMaterial` URL/params for the same `Closed` order with a forged
  `order` claiming `In Progress` → still review mode as above.
- Direct access, `Scheduled` (not started) order → "No eligible order" error state, no editing.

### V5 — Broker-down fail-soft start, then retry delivers once (US4, SC-003)

- Stop only the broker service (with user approval). Click btnConfirm on a fresh ERP `Scheduled` order.
- Expected (bounded by the COMP-mirrored loopback waits, ≤ ~30s): warning toast about the unconfirmed
  start notification, navigation still occurs, order reloads as `In Progress`, `mqttStrtPending`
  present, `mqttStrtSent` absent.
- Restart the broker; wait ≤ 2 timer cycles (≤ ~2–3 min). Expected: exactly one `STRT` on the topic
  (same MessageID as the pending marker), `mqttStrtSent` now set, logs show one STRT retry outcome.
- Re-click btnConfirm + rerun timers: still exactly one STRT total.
- Negative control: while broker is down, start a **local** `Scheduled` order — must navigate with
  no STRT warning and no markers (proves the warning is STRT-specific).

### V6 — Blocked statuses and races (FR-001/FR-009, SC-005)

- btnConfirm on `Hold`, `Completed`, and a missing/deleted (deleted after load) order: each stays on
  the schedule with a clear error; no navigation, no status change, no topic messages (75s watch).
- No selection: existing select-first error, unchanged.
- Two sessions clicking the same `Scheduled` order near-simultaneously (or double-click): one
  transition, at most one STRT; second session lands on `In Progress` edit mode or a clear message;
  a `Closed` order can never be returned to `In Progress` by any of these clicks.

### V7 — Restart idempotency (SC-003)

- With user approval, restart the Gateway after V1/V5. Wait one timer cycle.
- Expected: no duplicate STRT or COMP on the topic; markers unchanged; schedule/receive screens load clean.

### V8 — Regression sweep (SC-006)

- Pending Transfers screen still loads/works; schedule filters (incl. `Closed`/`Hold` visibility),
  due-date column, and editor "previously received lots" display unchanged; no new operator steps
  anywhere; no credentials or secrets in logs (`grep` the log excerpt saved to evidence).

## Evidence

Save under `specs/013-order-start-strt-review/evidence/`: `test-orders.md` (provisioned ids/states),
static-check outputs (S1–S5), captured STRT/COMP payloads (V1/V3/V5), log excerpts, and per-scenario
pass/fail notes keyed to V1–V8. Note the pre-existing gateway-churn files separately if they appear
in `git status` — do not commit or revert them as part of this feature.
