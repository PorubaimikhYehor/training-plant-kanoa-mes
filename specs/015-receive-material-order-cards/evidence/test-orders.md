# Test orders (feature 015)

Provisioned 2026-12-21 against the local stack (DB volume persisted from specs 011/013):

| Order | workOrderId | Source | Status at provisioning | Use |
|---|---|---|---|---|
| `TST_RCV_015A1` | 4011 | ERP_MQTT (fresh via `tools/create-receiving-order.sh TST_RCV_015A1`) | Scheduled (5), item 1003, reqdQty 10000 | Primary disposable: start via schedule Confirm, lot create/update/remove recalc, Confirm close |
| `TST_RCV_013A1` | 3008 | disposable (spec 013) | In Progress (3) | Pre-existing lots reference if needed |
| `TST_RCV_013C1` | 3010 | disposable (spec 013, local) | In Progress (3) | Pre-existing lots reference if needed |
| `TST_RCV_013D1` | 3011 | disposable (spec 013) | Closed (1) | Review-mode (V7) candidate |

Seed orders were not modified. `TST_RCV_015A1` null-source/ERP gate behavior follows spec 011/013 practice.

Provisioning adjustments (disposable 4011 only): status flipped Scheduled→In Progress via one-off SQL (013 precedent for test data; start flow itself was proven in spec 013), dueDate set to today so the schedule's default date filter includes it.
