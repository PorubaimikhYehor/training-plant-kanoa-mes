# Contract: Receive Material Page Interfaces (after 016)

**Feature**: [spec.md](../spec.md) | **Plan**: [plan.md](../plan.md)

This is a UI contract: it defines exactly what the production Receive Material page exposes after this feature, so implementation and verification agree. No external APIs are added; all MES data still flows through the existing `system.kanoa.*` calls.

## 1. Page composition

| # | Element | Before | After 016 |
|---|---|---|---|
| 1 | Page title "Receive Material" | present | unchanged |
| 2 | Order / Material / quantity cards (spec 015) | present | unchanged |
| 3 | **Output Lots section** (title, clear-selection / **+** / edit / delete actions, table) | provided by **embedded** `components/lotOperationEditor` | **inline on the page** (`flxOutputLots` subtree at the former embedded-view position, sizing `basis 200px`); no operation selector, Input Lots, or editor Save/Clear/Close |
| 4 | Destination Tank selector | present | unchanged |
| 5 | Confirm / Back actions | present | unchanged |

## 2. Removed interface

| Removed element | Consequence |
|---|---|
| Embedded view `components/lotOperationEditor` (path, its params `value/lotOperationName/serialName/orderNumber/itemId/itemUnitId/workOrderId/hideOperationHeader/readOnly`, and the page's param bindings to it) | Receive Material no longer embeds or passes params to a lot operation editor. Its `readOnly` param binding was dead (never read by the editor) and is dropped without replacement — page `custom.readOnly` is the single source (research R2/R4). |
| View resource `components/lotOperationEditor` (directory deleted) | Nothing in `kanoaCustomCore` may reference the path after this feature; the vendor `kanoa/mes/lots/lotOperationEditor` in `kanoaAPP` is a different path and is untouched. |

## 3. Page-owned Output Lots state (new/changed surface)

| Property | Origin | Meaning |
|---|---|---|
| `custom.lotOperationEvent {lotId, lotOperationEventId, lotOperationId}` | new page state, all-null at load | Replaces the editor's `params.value`; written back by the save method on first successful save |
| `custom.lotOperationEventInfo` | binding on `custom.lotOperationEvent` | Current operation-event row (Receive id injected); feeds `+`/edit/save |
| `custom.outputLotEvents.data` / `.selection` / `.userAction` | bindings ported from the editor | Order-mode merged lot list (spec 007), table selection, permission-derived actions |
| `custom.security` | binding ported from the editor | `{userId, config, userCRUD}` for the session user |
| `custom.display`, `custom.lotOperations` | bindings ported from the editor | Output Lots visibility rule (Receive resolved + allows output lots) |
| `custom.readOnly` | **existing page property (startup, spec 013)** | Single read-only source for all transplanted button guards; no second derivation |

## 4. Popup contract (unchanged)

Trigger: **+** (create) or pencil (edit) in Output Lots → `system.perspective.openPopup('outputLotEditor', 'components/outputLotEventEditor', …)`.

`params.value` on **create**: `lotEventId=null`, `lotOperationEventId` (current), `lotId` (current event's lot id only while the table is empty, else null), `lotOperationId`, `assetId`, `workOrderId` (order), `hideOperationHeader=true`, `serialName='RCV'`, `workOrderName` (order number), `itemId`/`itemUnitId` (order defaults, spec 010).

`params.value` on **edit**: `lotEventId` (selected), `lotOperationEventId` (**row's own** event), `lotId=null`, `lotOperationId`, `hideOperationHeader=true`. No item/unit/serial/order defaults.

The popup view, its defaults and its Save behaviour are not modified by this feature (comment-only caller-name updates permitted, research R7).

## 5. Page messages (the save handshake)

| Message | Scope | Sender → receiver | Payload / effect |
|---|---|---|---|
| `sendOutputLotEvent` | page | popup Save → **Receive Material root handler** (moved from the editor) | `{outputLotEventInfo, serialId}`; handler persists per data-model transitions and replies below. Exactly one handler MUST exist in the loaded page. |
| `outputLotEventSaved` | page | Receive Material handler → popup | `{ok, message}`; popup closes on `ok=true`, re-enables Save on `false` |
| `lotUpdate` | page (existing) | save method / delete button → Receive Material's existing `lotUpdate` handler | `{}`; handler reloads received quantity + lot count (specs 008/015). Now sent and handled within the same view. |

## 6. Behavioural guarantees carried over (checked by quickstart V1–V13)

1. Create defaults (order item/unit on **+** only, RCV serial, order number, per-lot location/time) — spec 005/010.
2. Every earlier lot for the order listed newest-first; earlier lots edited in place, item/unit immutable, never moved/duplicated — spec 007.
3. Save failure keeps the popup open; no duplicate on retry/double-click — spec 005.
4. Review mode (Closed) disables all lot mutations from the canonical status — spec 013.
5. Quantity cards + Confirm visibility follow every lot mutation without reload — specs 008/015.
6. Permissions: create/edit/delete follow the same `configureLots`/admin rule as today.
