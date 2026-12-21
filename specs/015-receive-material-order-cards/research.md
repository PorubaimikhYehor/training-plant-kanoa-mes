# Research: Receive Material Order Cards on the Production Page

**Feature**: `015-receive-material-order-cards` · **Date**: 2026-12-21 · **Spec**: [spec.md](spec.md)

## R1 — Card placement and structure transplant

**Decision**: Port the variant 6 card section (branch `POC`, `testing/receiveMaterialCards/variant6`) into the production `training/receiveMaterial` view, replacing the five flat header containers (`flxCntOrder`, `flxCntTitle`, `flxCntTarget`, `flxCntSchedule`, `flxCntStatus`) and removing `flxCntQty`. Root order becomes: page title, existing `flxCntProgress` (progress bar / no-order message, unchanged), Order+Material card row, embedded lot operation editor, tank selector, actions. The cards therefore sit directly above the embedded editor that contains the Output Lots table.

**Rationale**: The removed containers are contiguous at the top of the page; the editor below them is the Output Lots area the requester named. Variant 6's structure (Order card, Material card side by side, three quantity cards) maps 1:1 onto new containers in the same position; no other page area moves.

**Alternatives considered**: (a) Inserting cards inside the lot operation editor above its Output Lots section — rejected: the editor is a shared custom component with its own Input/Output sections, and the duplicated fields being removed live in the Receive Material view, not the editor; (b) keeping the flat rows and adding cards below them — rejected: duplicates remain, defeating FR-007.

## R2 — Binding remap from mock to live order data

**Decision**: Keep variant 6's component structure and styles; remap every value binding from `view.custom.mockOrder.*` to the page's existing `view.custom.order.*` (order number, description/title, due date, status, material, target quantity, unit). Reuse the productionpage's existing value transforms verbatim where they exist (order number/title/status `—` placeholder transforms, target quantity `#,##0.###` + unit transform, due-date `MM/dd/yyyy` + "Unavailable" transform — the production transforms are supersets of the POC's because they handle real `Date` values, epochs and client time zones). Material name binds to `order.material`; material description binds to the new `order.materialDescription` (R3). Bold is carried by the value labels' style (`fontWeight: bold` on the variant 6 order-number/material-name styles), captions for Order Number and Name do not exist in variant 6 and stay absent, as do the Title/Description captions.

**Rationale**: The production page never had mock data; its `custom.order` is loaded canonically by `onStartup` (spec 013). Reusing its transforms preserves proven formatting (spec 006 due-date behavior, spec 010 quantity formatting) instead of regressing to POC mock-oriented transforms.

**Alternatives considered**: Copying variant 6 bindings/transforms verbatim and pointing them at `custom.order` — rejected for due date (POC transform assumes ISO strings; production values are dates) and for status colour (R3).

## R3 — Status colour and material description from the canonical order row

**Decision**: Extend `_orderSummary()` in `custom.ops.receiving` with two fields already present on the canonical row loaded by `_getOrder()` (`getProductionOrders`): `'statusColor': order.get('statusColor')` and `'materialDescription': order.get('itemDescription')`. The status chip binds its background to `order.statusColor` with the variant 6 chip transform (contrasting text via `system.kanoa.utilities.getContrastingColor`, neutral fallback), exactly as the schedule's `buildElement` does. No POC-style DB lookup by status name remains — the colour travels with the order the page already loaded.

**Rationale**: The canonical row already carries both fields (the schedule dataset exposes `statusColor` and `itemDescription`); `_orderSummary` currently drops them, and conflates description by falling back `workOrderTitle or itemDescription`. Adding the two fields is additive and read-only; every consumer gets a superset. This satisfies "colour of status from database" in production form: it is the configured colour in `mes.workOrderStatus` for the order's status.

**Alternatives considered**: (a) Variant 6's onStartup `getProductionOrderStates` lookup by status name — rejected: an extra DB round-trip per page load for a value the canonical order row already has, and it can disagree with the loaded order's status during races; (b) leaving description as the fallback field — rejected: Material card Description must be the material description even when the order has a title (FR-004).

## R4 — Actual quantity source and recalculation trigger

**Decision**: Actual Quantity = `custom.receivedQtyKg`, the total the page already loads at startup via `custom.ops.receiving.getReceivedQtyForOrder(workOrderId)` (sum of enabled `Receive` output lot-event quantities for the order, kg-validated). Recalculation on lot changes reuses the existing page-message path: the lot operation editor already sends the page-scoped `lotUpdate` message after every lot save, update, and delete (input and output); the Receive Material `lotUpdate` handler already refreshes `custom.orderLotCount`. Extend that handler to also reload `receivedQtyKg` via `getReceivedQtyForOrder` and assign it to `custom.receivedQtyKg`; Remaining is a display binding derived as `max(targetQty − receivedQtyKg, 0)`. On reload failure the handler sets a visible `errorMessage` and `receivedQtyKg = None`, which the quantity bindings render as "Unavailable" (FR-011) — never the stale number presented as current.

**Rationale**: `lotUpdate` is the editor's universal "a lot changed" signal (verified in the editor source: save, update, delete all send it); input-lot changes merely recompute the same output sum harmlessly. Persisted-event summation (not unsaved editor rows) matches how Confirm and the fully-received checks already reason about received quantity, so cards, validation, and close all agree.

**Alternatives considered**: (a) Listening to `outputLotEventSaved` as well — rejected: it fires only on output-lot save, not on update/delete, so it cannot alone satisfy FR-010; (b) refreshing on a timer/poll — rejected: stale windows and needless DB load; (c) summing the editor's in-memory table rows in the page — rejected: duplicates the canonical sum logic and can drift from persisted events.

## R5 — Removing the editable Actual Qty field

**Decision**: Remove `flxCntQty` (label, `numActualQty`, unit label) and retire `custom.actualQtyKg`: delete its assignments in `onStartup` (default-remaining prefill and review-mode received display) and its custom key, after confirming by search that nothing else consumes it. The startup fully-received / target-unavailable error logic is preserved, re-expressed purely on `receivedQtyKg` vs target (it already computes remaining from those). Confirm gating (`btnSubmit` display: not read-only AND lot count > 0 AND tank selected) and `confirmOrderReceipt(workOrderId, tankAssetId, authUser)` are untouched — neither reads `actualQtyKg` today (verified in view scripts and module).

**Rationale**: The field is dead weight in the current flow: lot quantities are entered in the lot editor, and the cards now display Actual. Keeping a hidden editable value would recreate the removed duplication.

**Alternatives considered**: Keeping the field but making it read-only as the Actual display — rejected: the requester explicitly lists Actual Qty among fields to remove, and the quantity card is that display.

## R6 — Quantity card bindings

**Decision**: Target card binds the production target transform (`order.targetQty` + `order.unitName`, missing target → "Unavailable"). Actual card binds an analogous expr-struct over `custom.receivedQtyKg` + unit (missing/unloaded received total → "Unavailable", never zero-collapsed). Remaining card binds an expr-struct over target + received + unit computing `max(target − received, 0)` in the transform (missing target or missing received total → "Unavailable"). All three values are display labels (`titleMedium`, centered: cards carry `alignItems/justify: center` and values carry `textAlign: center`); floating titles are absolute-positioned and unaffected by centering, matching Order/Material cards.

**Rationale**: Mirrors variant 6's proven binding patterns with production sources; "Unavailable" for an unloadable Actual (FR-011) rather than a misleading zero.

**Alternatives considered**: Computing Remaining in `onStartup`/handler into a custom property — rejected: a derived binding cannot go stale when either input changes (e.g., recalculation handler updates only `receivedQtyKg`).

## R7 — Principle VI approval scope

**Decision**: No new script module, method, component, or style class is created. The only custom-code change is two additive read-only fields in the existing `_orderSummary()` of the already-approved `custom.ops.receiving` module, plus view configuration/scripts on the already-customized Receive Material view. Recorded here as the Principle VI approval for this feature (precedent: spec 013's approval for extensions of the same module); production adoption of variant 6 is exactly the separate feature spec 014/FR-019 required.

**Rationale**: Native Kanoa data (`getProductionOrders` row) already supplies every card value; the work is presentation and reuse of the existing received-quantity total and lot-change signal.

**Alternatives considered**: A new `getOrderCards` module method — rejected: unnecessary surface; `_orderSummary` is the canonical shaping point every entry path already uses.
