# Contract: Receive Material Page Interfaces

**Feature**: `015-receive-material-order-cards` · **Date**: 2026-12-21 · **Spec**: [spec.md](../spec.md)

This is a UI contract: it defines exactly what the production Receive Material page must expose after this feature, so implementation and verification agree. No external APIs are added.

## Page structure contract (top to bottom)

| # | Element | Contract |
|---|---|---|
| 1 | Page title "Receive Material" | unchanged |
| 2 | Progress / no-order container | unchanged (spec 013 behavior) |
| 3 | Order+Material card row | variant 6: Order card and Material card side by side in one wrapping row (stack on narrow widths) |
| 4 | Embedded lot operation editor | unchanged, including Input/Output Lots, read-only review behavior (spec 013), and its `lotUpdate` page messages |
| 5 | Destination Tank selector | unchanged |
| 6 | Confirm / Back actions | unchanged gating and behavior (specs 008/013) |

**Removed and must not exist anywhere on the page**: flat Order #, Title, Target Qty, Due Date, Status rows; editable Actual Qty field (`numActualQty` and its container); any editable input inside the cards.

## Card contract

| Card | Floating title | Values (all read-only) | Formatting / fallback |
|---|---|---|---|
| Order | "Order" | bold order number (no caption); title (no caption); due date + status chip on bottom line | order number/title `—` when empty; due date `MM/dd/yyyy`, "Unavailable" when missing; chip background = order's system status colour, contrasting text, neutral fallback when colour missing |
| Material | "Material" | bold material name (no caption); material description (no caption) | `—` when empty |
| Target Quantity | "Target Quantity" | centered target value + unit | `#,##0.###` + unit; "Unavailable" when target missing |
| Actual Quantity | "Actual Quantity" | centered actual value + unit | sum of the order's lot quantities; "Unavailable" when the total is not loaded |
| Remaining Quantity | "Remaining Quantity" | centered remaining value + unit | `max(Target − Actual, 0)`; "Unavailable" when target or total missing |

All card titles use the floating `lblTitle` pattern from the lot operation editor; all cards use the same top margin (8px container margin) so titles have equal empty space. Quantity values are centered (`alignItems`/`justify` center on the card, `textAlign: center` on the value); titles are absolute-positioned and not centered.

## Order summary contract (internal)

`_orderSummary()` returns its previous fields unchanged **plus**:

| New field | Source | Consumer |
|---|---|---|
| `statusColor` | canonical row `statusColor` | Order card status chip |
| `materialDescription` | canonical row `itemDescription` | Material card description |

Additive only: existing consumers (schedule navigation, Confirm, review mode) receive a superset and behave as before.

## Recalculation contract

- Trigger: page-scoped `lotUpdate` message from the lot operation editor (sent after lot save, update, and delete), handled in the Receive Material view.
- On `lotUpdate`: refresh the order lot count (existing behavior) **and** reload the received total via `getReceivedQtyForOrder(workOrderId)` into `custom.receivedQtyKg`.
- On reload failure: set a visible error message and `custom.receivedQtyKg = None` so quantity cards render "Unavailable" — stale totals must never be presented as current.
- Input-lot changes also fire `lotUpdate`; recomputing the output sum is harmless and required for uniformity.
- No polling, no timers, no writes from the cards or the handler beyond the existing reads.
