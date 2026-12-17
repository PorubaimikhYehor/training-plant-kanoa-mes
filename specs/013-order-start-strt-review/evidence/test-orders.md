# Spec 013 — Test orders (T003 provisioning, 2026-12-17)

Source: read-only discovery via `mes.vwWorkOrder` (sqlcmd in the `db` container, password from
`.env`, never printed), then fresh orders created through the real inbound MQTT path
(`tools/create-receiving-order.sh`). Status ids: Closed=1, Hold=2, In Progress=3, Released=4,
Scheduled=5 (`mes.vwWorkOrderStatus`). Sources: ERP=1, MES=2, ERP_MQTT=1002 (`mes.workOrderSource`).

## Fresh disposable orders created this session (mutating scenarios)

| workOrderId | Name | Status | Source | Intended use |
|---|---|---|---|---|
| 3008 | TST_RCV_013A1 | Scheduled | ERP_MQTT | V1 start (ERP happy path) |
| 3009 | TST_RCV_013B1 | Scheduled | ERP_MQTT | V5 broker-down start (spare) |
| 3010 | TST_RCV_013C1 | Released | MES (local) | V2 local Released start, zero STRT |

Deviation from tasks.md T003 wording (documented per T025): there is no shell-accessible Gateway
script console in this environment, so 013C1's state was set by a one-off SQL `UPDATE mes.workOrder
SET workOrderStatusId=4, workOrderSourceId=2` on this fresh disposable copy only (local dev DB;
test-data provisioning only — no application code uses SQL). Seed orders were not modified.

## Pre-existing orders used read-only / review

| workOrderId | Name | Status | Source | Lot events | Use |
|---|---|---|---|---|---|
| 1013 | YP-RCV-000001 | Closed | ERP_MQTT | 12 | V4 review (lots visible) |
| 1009 | TST_RCV_000001 | Closed | ERP_MQTT | 9 | V4 review alternate |
| 2 | RCV-00001 | Scheduled | **NULL** | 3 | Seed order — NOT mutated; see gate finding below |
| 1 | RCV-O-00001 | Closed | **NULL** | 6 | Seed order — NOT mutated |
| 2008 | YP0001 | Scheduled | ERP_MQTT | 1 | untouched reserve |

## Gate finding (changes research R3 assumption)

The spec assumption "orders with a missing source record are assumed not to exist" is **false**:
seed orders `RCV-00001`/`RCV-O-00001` have NULL `workOrderSourceName`. Mirroring the COMP gate
(absent source publishes) would therefore publish STRT for a known local seed order, contradicting
decision Q1 ("only for ERP_MQTT-sourced orders"). **Decision taken at implementation**: STRT uses a
positive gate — publish only when `workOrderSourceName == 'ERP_MQTT'`. The COMP gate in
`publishCompletionOnce` is unchanged. Docs updated accordingly (research R3, data-model, STRT
contract, plan/tasks wording).

## Addendum (implementation approval gate, later same day)

The requester explicitly chose **COMP-parity gating** over the positive gate above
("Mirror COMP gate instead"). `publishStartOnce` was changed before first load to skip only when a
source name is present and ≠ `ERP_MQTT`. Consequence: starting the NULL-source seed order
`RCV-00001` would publish a header-only STRT (`RcvngOrderNum=RCV-00001`); it is not used for
start scenarios in this verification. Docs (research R3, data-model, STRT contract, plan, tasks)
were updated to match.
