# Contract: Receiving Entry, Access Modes, and View Interfaces — Feature 013

Extends the view/script contracts of specs 001–011. Unchanged contracts (`receiveOrder`,
`confirmOrderReceipt` eligibility, COMP hook, lot-editor received-lots display, due-date/item prefill)
remain as documented there; only the deltas below are new.

## C1. `custom.ops.receiving.startReceivingOrder(workOrderId, authUser)` (NEW)

Location: `kanoaCustomCore/.../script-python/custom/ops/receiving/code.py` (approved module extension).
Caller: `training/receivingOrdersSchedule` `btnConfirm` only. Runs under `_acquireOrderLock`.

Return: existing envelope `{status, message, data}`.

| Case (canonical status) | `status` | `data` additions | Side effects |
|---|---|---|---|
| `Scheduled`/`Released`, write+verify OK, ERP, STRT confirmed | `SUCCESS` | `transitioned=true`, `accessMode='edit'`, fresh `order`, `strtStatus='SENT'` | Status → `In Progress`; one STRT sent |
| Same, STRT unconfirmed/error at publish | `SUCCESS` | `transitioned=true`, `accessMode='edit'`, `strtStatus='PENDING'` (or `ALREADY_SENT`) | Status → `In Progress`; STRT pending, timer completes it |
| Same, non-ERP source | `SUCCESS` | `transitioned=true`, `accessMode='edit'`, `strtStatus='SKIPPED_NOT_ERP'` (or `NONE` if gate outcome is `NOT_ELIGIBLE` from publish fn) | Status → `In Progress`; no publish |
| `In Progress` | `SUCCESS` | `transitioned=false`, `accessMode='edit'`, `strtStatus='NONE'` | None |
| `Closed` | `SUCCESS` | `transitioned=false`, `accessMode='review'`, `strtStatus='NONE'` | None |
| Missing order / `Hold` / `Completed` / other | `NOT_ELIGIBLE` | `order=null`, `accessMode=null` | None; logged |
| Unresolvable user | `AUTHENTICATION_ERROR` | — | None; logged |
| Unresolvable `In Progress` status, write failure, or reload mismatch | `CONFIGURATION_ERROR`/`ERROR` | — | None (no partial transition claim); no STRT; logged |

Notes: user resolution via existing `getAuthenticatedUserId(authUser)`; status write via
`updateProductionOrderField` + reload verification exactly as COMP close does for `Closed`;
STRT hook call wrapped in try/except (as the COMP hook is) so ERP failure can never fail the transition.

## C2. `custom.ops.receiving.getReceivingOrder(workOrderId)` (CHANGED)

Envelopes and `data.order` (`_orderSummary`) unchanged. Eligibility/mode change:

| Canonical status | Result |
|---|---|
| `In Progress` | `SUCCESS`, `data.accessMode='edit'` |
| `Closed` | `SUCCESS`, `data.accessMode='review'` |
| `Scheduled`/`Released` | `NOT_ELIGIBLE` — message directs operator to the schedule to Confirm/start |
| Missing/other (incl. `Hold`) | `NOT_ELIGIBLE` (existing messages) |

Callers: `training/receiveMaterial` onStartup (now always, when workOrderId known — C4) and,
outside this feature's scope, the deprecated `receivingOrdersSchedule_ai_old` view (accepted impact;
see research R2). The schedule `btnConfirm` no longer calls this function.

## C3. `custom.erp.mqtt.publishStartOnce(workOrderId)` (NEW) + timer extension

Returns `{status, message, data}` with `status ∈ {SUCCESS, ALREADY_SENT, NOT_ELIGIBLE, ERROR}`
(mirroring `publishCompletionOnce`); `data` carries `workOrderId`, `workOrderName`, `messageId`
(when minted/reused), `topic`, `markerStatus`. Full gate/marker semantics:
[receiveconf-strt-outbound.md](receiveconf-strt-outbound.md). `retryPendingConfirmations()` keeps its
name/signature and additionally runs the STRT scan, logging separate counts; no Gateway hook, topic,
namespace, or env changes.

## C4. `training/receivingOrdersSchedule` — `btnConfirm` (CHANGED)

- Guards unchanged: no selection → existing error message + toast, stay.
- Calls `startReceivingOrder(selected.workOrderId, self.session.props.auth.user)`.
- `SUCCESS` → navigate to `training/receiveMaterial` with the same params as today
  (`value={workOrderId, scheduleBlockId, order:<fresh summary>, scheduledStart, orderNotes}`,
  `order` now always post-transition/post-reload) — plus, when `strtStatus='PENDING'`, a warning
  toast before navigating (fail-soft notice). `accessMode` in params is informational only.
- Non-`SUCCESS` → stay; visible toast error with the returned message (the previous
  `custom.errorMessage`-only feedback was not rendered by this view — verified; assignment may be kept
  for parity but the toast is the operator-visible channel).
- Button visibility (`canConfirm` security binding) and disable-while-running behavior unchanged in
  model; implementer must ensure a double-click cannot double-invoke (existing per-order lock +
  status branch make a race safe regardless).

## C5. `training/receiveMaterial` — access mode and read-only controls (CHANGED)

Params unchanged (`value={workOrderId, order, scheduleBlockId, scheduledStart, orderNotes}`); `order`
is now advisory only — onStartup always re-derives eligibility/mode via C2 when `workOrderId` is known
(falling back to the existing error state on `NOT_ELIGIBLE`). New view state:
`custom.readOnly` (bool, default `false`).

| Control | Edit mode (today) | Review mode (`Closed`) |
|---|---|---|
| `btnSubmit` "Confirm" | Shown when lots+ tank (existing rule) | **Not shown** |
| `btnBack` "Back" | Enabled (not while submitting) | Enabled (unchanged) |
| `evTreeTank` destination tank | Selectable | Visible; selection rejected by handler guard + `clearSelection` revert; `tankAssetId` immutable |
| `numActualQty` | Editable per existing rule | Disabled; shows received quantity; target-qty error messages suppressed |
| Embedded `components/lotOperationEditor` | Full function | `params.readOnly=true` (C6); received-lots table still shown/scrollable |
| Order header labels | Existing bindings | Unchanged (status shows `Closed`) |

In edit mode every row is byte-for-byte today's behavior. Auth/user passing, `confirmReceiveOrder`
handler, and `lotUpdate` handling are unchanged.

## C6. `components/lotOperationEditor` — `params.readOnly` (NEW, optional)

New optional input param `readOnly` (bool, default `false`). Absent/false ⇒ behavior identical to
specs 005/007/010 (including vendor-shaped usage by any other embedder). When `true`:

- All mutation controls disabled: both sections' add/edit/delete/clear-selection buttons,
  `btnClear`, `btnSave`; `ddLotOperation` and `dateTimeInput` enabled-state ANDed with not-readOnly.
- Script guards (early return) in: all mutation button `onActionPerformed` scripts (both sections),
  `btnUpdateLotOperation`, `btnClear`, `saveLotOperation` custom method, and message handlers
  `sendOutputLotEvent` / `sendInputLotEvent` / `opAssetSelected`.
- Tables, paging, selection, and `btnClose` unchanged. `components/outputLotEventEditor` unchanged
  and unreachable in read-only mode (its only openers are the guarded add/edit buttons).
- `training/receiveMaterial` binds `props.params.readOnly ← view.custom.readOnly` with the same
  property-binding pattern as its existing editor params (`workOrderId`, `itemId`, …).

## C7. Explicitly unchanged

`receiveOrder`/`confirmOrderReceipt` eligibility and envelopes, COMP payload/markers/hook,
`getScheduledReceivingOrders`, pending-transfers flow, deprecated schedule copies,
`components/outputLotEventEditor`, all `kanoaAPP`/`KANOA_SCRIPTS` resources, Cirrus config,
topics, and environment variables.
