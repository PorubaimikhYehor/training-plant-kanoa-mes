# Data Model: Inline Output Lots on Receive Material

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-22

No MES schema or stored data changes. This model describes the **view state** of the Receive Material page after the move (the relocated lot operation editor state, re-homed), the lot rows it displays, and the state transitions the ported scripts drive. All MES reads/writes continue through the existing `system.kanoa.*` lot APIs — entities, fields and validation below are the pre-existing contracts of specs 005/007/010, restated for the new location.

## Entities

### Receiving order (page state, existing — unchanged)

- **Source**: `view.custom.order`, loaded at page startup via `custom.ops.receiving.getReceivingOrder(workOrderId)` (canonical reload; spec 013).
- **Fields used by Output Lots**: `workOrderId` (order link + order-lot listing), `orderNumber` (popup order label), `itemId`, `itemUnitId` (popup `+` defaults, spec 010), `targetQty`, `status` (cards/confirm surroundings).
- **Access mode** (derived at load, stored in page `custom.readOnly`): `edit` for In Progress → lot actions enabled per permissions; `review` for Closed → all lot mutations blocked, table readable. Never taken from navigation params alone.

### Output lot row (table row)

One row per lot event returned by the ported `custom.outputLotEvents.data` binding: the current lot operation event's output lots **merged** (deduped by `lotEventId`) with **all** Receive output lots of the order across earlier events, sorted newest first (untimed rows last) — spec 007 semantics, unchanged.

- **Visible fields** (table columns): `lotName` (Lot #), `itemName`, `lotEventQty`, `itemUnitName` (UOM), `lotStateName`, `assetName` (Location), `tStamp` (Time).
- **Carried (hidden) fields the scripts rely on**: `lotEventId`, `lotId`, `lotOperationEventId` (which event the lot belongs to — drives the edit-in-place branch), `itemId`, `itemUnitId`, `assetId`, `assetTransportId`, `workOrderId`, `itemSourceId`, `lotStateId/ReasonId`, `shiftId`, `comment`.
- **Relationships**: each row belongs to exactly one lot operation event (`lotOperationEventId`); rows created during the current page session belong to the current event (Entity below), rows from earlier visits keep their own events forever (never re-parented).

### Lot operation event state (new page property)

- **Name/shape**: `custom.lotOperationEvent = {lotId, lotOperationEventId, lotOperationId}`, mirroring the shape the embedded editor received as `params.value` (research R3).
- **Lifecycle**: starts all-null → first successful save creates the event and the write-back sets `lotOperationEventId` (dict-copy assign) → `custom.lotOperationEventInfo` binding re-runs and supplies the event row (with Receive `lotOperationId` injected) to subsequent **+**/edit/save calls → later lots in the same visit join the same event. A failed save MUST NOT overwrite it.
- **Validation**: `lotOperationId` is for display/lookups only; the authoritative operation for recording is the Receive operation resolved in the info binding — if it cannot be resolved, Output Lots stays hidden/unavailable (display rule), never records under a wrong operation.

### Lot operation event info (derived row)

- **Source**: binding on `custom.lotOperationEvent` → `getLotsForLotOperationEvent(lotOperationEventId or -1)` row 0, with Receive `lotOperationId` injected when null (spec 005 R1, re-applied on every rebuild so saves cannot drop the lock).
- **Fields consumed downstream**: `lotOperationEventId`, `lotOperationId`, `lotId` (first-lot identity for **+**), `assetId` (header asset mirror target; may be null in the Receive flow), `tStamp` (null → set to now at save).

### Security / user action (derived, ported unchanged)

- `custom.security = {userId, config, userCRUD}` from the session user.
- `custom.outputLotEvents.userAction = {canCreate, canRead, canUpdate, canDelete}`: `canCreate` requires gateway admin or `configureLots` permission; `canUpdate/canDelete` additionally require a selected row. Button visibility (`position.display`) follows these; button enablement additionally honours `custom.readOnly`.

### Lot editor session (popup state — unchanged view)

- **Input**: popup `params.value` built by **+** (create: `lotEventId=null`, current `lotOperationEventId`, `lotId` only when the table is empty, `assetId`, `workOrderId`, `hideOperationHeader=true`, `serialName='RCV'`, `workOrderName`, `itemId`, `itemUnitId` from the order) or by pencil (edit: selected `lotEventId`, the **row's own** `lotOperationEventId`, no item/unit/serial defaults).
- **Output**: page message `sendOutputLotEvent {outputLotEventInfo, serialId}` on Save (with `custom.saving` guard in the popup); caller replies `outputLotEventSaved {ok, message}` (page scope) — popup closes on `ok`, re-enables Save otherwise. Contract unchanged by this feature (see contracts/view-interfaces.md).

## State transitions (lot save paths, ported verbatim)

1. **Create (new lot)**: popup Save → handler injects `workOrderId` if missing → serial consumed (`getNextSerialNumber` + `addLot` when a serial definition is selected) → row appended to `outputLotEvents.data` locally → `saveLotOperation()` filters to new + current-event rows → `executeLotOperation(info, [], outputs, userId)` → on success event id written back, bindings refreshed, `lotUpdate` sent, reply `ok=true`; on failure bindings refreshed (local row discarded), editor stays open, reply `ok=false`.
2. **Edit current-event lot**: same path with `lotEventId` set — row replaced locally, then `executeLotOperation` as above.
3. **Edit earlier-event lot**: handler detects `lotOperationEventId ≠ current` → validates item/unit unchanged → resolves lot/asset/transport/order ids from the edited paths/names → `updateLotEvent` **in place only** (its own event/time/location preserved) → reply. Never routed through the current event's `executeLotOperation`.
4. **Delete**: button calls `deleteLotEvent(lotEventId, userId)` directly → toast → `refreshBinding(outputLotEvents.data)` → `lotUpdate`.
5. **Page reaction**: `lotUpdate` (existing page handler) reloads received quantity and lot count for the cards/Confirm (specs 008/015) — unchanged, now sent from the same view that hosts the table.

## Validation rules (preserved, enforced where they are enforced today)

- Popup Save is available only with lot name, item, quantity, unit, lot state and location present (popup-side rule, unchanged).
- `readOnly` (review mode) blocks every mutation at three layers: button scripts return early, buttons disabled, handler returns early. Defence in depth is retained.
- Earlier-lot item/unit immutability is enforced in the edit branch of the save handler, not merely by disabling popup fields.
- Exactly-one-processing invariant: one `sendOutputLotEvent` handler exists on the page and the embedded editor that used to host the other copy is unreferenced and removed (research R6).
