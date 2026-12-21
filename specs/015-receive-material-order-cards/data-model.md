# Data Model: Receive Material Order Cards on the Production Page

**Feature**: `015-receive-material-order-cards` · **Date**: 2026-12-21 · **Spec**: [spec.md](spec.md)

No new stored data. This feature extends one existing read model and derives display values.

## Order summary (extended read model)

Produced by `_orderSummary(order)` in `custom.ops.receiving` from the canonical `getProductionOrders` row (`_getOrder`). Existing fields unchanged; **two fields added**:

| Field | Source (canonical row) | Used by | Notes |
|---|---|---|---|
| `workOrderId` | `workOrderId` | recalculation, Confirm | existing |
| `orderNumber` | `workOrderName` | Order card (bold, no caption) | existing |
| `description` | `workOrderTitle` or `itemDescription` fallback | Order card title (no caption) | existing fallback kept for orders without a title |
| `material` | `itemName` (≤30 chars) | Material card name (bold, no caption) | existing |
| `materialDescription` | `itemDescription` | Material card description (no caption) | **new** — independent of order title |
| `targetQty` | `reqdQty` | Target quantity card | existing |
| `unitName` | `itemUnitName` | all quantity cards | existing |
| `status` | `workOrderStatusName` | status chip text | existing |
| `statusColor` | `statusColor` | status chip background | **new** — configured colour of the order's status |
| `dueDate` | `dueDate` | Order card due date | existing |
| `itemId`, `itemUnitId` | `itemId`, `itemUnitId` | lot editor params | existing, unchanged |

Validation rules: all fields are read-only projections of the canonical row; missing values render through the existing placeholders (`—` for empty text, "Unavailable" for due date / quantities), never blank or fabricated.

## Received quantity (existing derivation, reused)

- `receivedQtyKg` — loaded by `getReceivedQtyForOrder(workOrderId)`: sum of `lotEventQty` over the order's enabled `Receive` output lot events, requiring kg units and finite non-negative quantities; any violation returns an error result instead of a total.
- Loaded at page startup into `view.custom.receivedQtyKg`; **reloaded on every `lotUpdate` page message** (lot create/update/remove in the editor). On failure: `receivedQtyKg = None` + visible `errorMessage`.

## Derived display quantities

| Display | Derivation | Missing/unloaded |
|---|---|---|
| Target Quantity | `order.targetQty` formatted `#,##0.###` + unit | "Unavailable" |
| Actual Quantity | `custom.receivedQtyKg` formatted + unit | "Unavailable" (never a stale total) |
| Remaining Quantity | `max(targetQty − receivedQtyKg, 0)` formatted + unit | "Unavailable" if target or received total is missing |

Remaining is computed in the display binding from its two inputs — never stored, never entered, never negative.

## Removed state

- `custom.actualQtyKg` and the `numActualQty` editable field are retired: the editor enters lot quantities, Confirm never consumed the field, and Actual Quantity is now the derived received total above.
- Cards have no editable inputs and no writes; `custom.order` remains the single source for card values, refreshed canonically at load (spec 013) and for quantities on `lotUpdate`.
