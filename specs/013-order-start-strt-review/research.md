# Research: Order Start on Confirm, STRT Notification, and Closed-Order Review

**Feature**: 013-order-start-strt-review | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

All NEEDS CLARIFICATION items from the spec's Assumptions are resolved below. Evidence is from the
repository as of 2026-12-17 (file/line references are to the current checkout).

## R1 — Where the start transition and branch logic live

- **Decision**: Add one server-side entry function `startReceivingOrder(workOrderId, authUser)` to the
  already-approved `custom.ops.receiving` module (`kanoaCustomCore/.../script-python/custom/ops/receiving/code.py`).
  It acquires the existing per-order lock (`_acquireOrderLock`), reloads the canonical order, and branches:
  - `Scheduled`/`Released` → resolve `In Progress` status id via
    `system.kanoa.order.getProductionOrderStates({'workOrderStatusName': 'In Progress'})`, persist with
    `system.kanoa.order.updateProductionOrderField(workOrderId, 'workOrderStatusId', id, userId)`
    (exact pattern already verified at `confirmOrderReceipt` for `Closed`, `code.py:1123-1129`),
    reload and verify `In Progress`, then call the STRT hook (R3). Any resolution/write/verify failure
    returns an error result and publishes nothing.
  - `In Progress` → no write, no publish (`transitioned=False`).
  - `Closed` → no write, no publish (`accessMode='review'`).
  - anything else / missing → `NOT_ELIGIBLE`, no side effects.
  The return envelope reuses `makeResult` with
  `data={order (fresh _orderSummary), accessMode, transitioned, strtStatus}` where
  `strtStatus ∈ {SENT, PENDING, ALREADY_SENT, SKIPPED_NOT_ERP, NONE}` (NONE for resume/review).
  `btnConfirm` becomes a thin script: call it with `self.session.props.auth.user` (precedent:
  `training/pendingTransfers` button script calling `retryTransfer(..., self.session.props.auth.user, ...)`),
  navigate on `SUCCESS` (warning toast first when `strtStatus='PENDING'`), otherwise show the error.
- **Rationale**: Constitution Principle VI forbids reusable business logic in inline view scripts; the
  lock, canonical reload, verified write, and ERP hook belong beside `confirmOrderReceipt`, which already
  follows exactly this shape (lock → reload → status writes → verify → `publishCompletionOnce` hook).
  The schedule view's current `self.view.custom.errorMessage` assignment is not displayed anywhere
  (no such custom property/binding exists in that view — verified), so visible feedback uses
  `system.kanoa.toast.show`, the pattern already used by that view's delete/check-ERP actions.
- **Alternatives considered**: Branching inside the `btnConfirm` script with `getReceivingOrder` +
  a view-side status write — rejected: duplicates transition logic in the view, bypasses the per-order
  lock and authenticated-user resolution (`getAuthenticatedUserId`, `code.py:91`), and scatters the
  STRT hook. Widening only `getReceivingOrder` and letting Receive Material start orders on load —
  rejected: spec Opt 1 makes the schedule Confirm click the trigger, and a landed-on page silently
  mutating status violates least surprise.

## R2 — `getReceivingOrder` contract and the canonical access mode

- **Decision**: Widen `getReceivingOrder(workOrderId)` to be the "may this order open Receive Material
  right now, and in which mode" predicate: `In Progress` → `SUCCESS` + `accessMode='edit'`;
  `Closed` → `SUCCESS` + `accessMode='review'`; `Scheduled`/`Released` → `NOT_ELIGIBLE` with a
  "return to the schedule and Confirm to start" message; missing/other → existing `NOT_ELIGIBLE`.
  `data.order` remains the unchanged `_orderSummary` shape (it already carries `status`).
  `training/receiveMaterial` `onStartup` MUST call it whenever a `workOrderId` is known — including
  when navigation params already carry an `order` object — and use its canonical summary + mode;
  param-supplied `orderNotes`/`scheduledStart` handling and the notes fallback are preserved.
  A new `view.custom.readOnly` (default `false`) is set from `accessMode`.
  In review mode, startup suppresses the target-quantity error messages and shows the received
  quantity in the (disabled) Actual Qty field.
- **Rationale**: Caller inventory (verified): `getReceivingOrder` is called only by
  `training/receiveMaterial` (fallback load), `training/receivingOrdersSchedule` btnConfirm
  (rewired by R1, no longer calls it), and the deprecated `receivingOrdersSchedule_ai_old` copy
  (out of scope per spec 009; its start flow stops working for pre-start orders, which is acceptable
  for a deprecated view and must be noted in the plan). Making the predicate status-exact is what
  makes direct-URL access resolve correctly (spec FR-007/FR-009): a stale/tampered `order` param
  claiming `In Progress` for a `Closed` order still yields review mode.
- **Alternatives considered**: Trusting the passed `order.status` when params carry an order —
  rejected: that is precisely the tamper/staleness hole FR-007 forbids. Keeping `Scheduled` as
  editable-open — rejected: it would let direct navigation bypass the Opt 1 start transition and
  its STRT. Returning mode only via navigation params — rejected for the same reason; params may
  carry it as a hint but canonical reload decides.

## R3 — STRT payload, gate, once-only publish, and retry scan

- **Decision**: In `custom.erp.mqtt` (extension of the approved spec 011 module):
  - `buildStrtPayload(order, metadata, messageId)` builds a header-only `RECEIVECONF` reusing the
    preserved template blocks exactly as `buildReceiveconf` does — `Header`, `ReceivingOrderHeader`
    (`HEADER_COLUMNS_XML` + one row with `Status=STRT`, `RcvngOrderNum`, `RcvngOrderType=PO`,
    `DeliveryOrderNum` echo, same empty vendor/vehicle fields), `ReceivingOrderItems`
    (`ITEM_COLUMNS_XML` + `Table` block, **zero** `ReceivingOrderItems_Row` elements),
    `ReceivingOrderText` — and parses clean with `minidom`. Implementation generalizes
    `buildReceiveconf(headerValues, itemRows, status='COMP')` with the at-least-one-row guard applying
    only to `COMP`, so `COMP` output must stay byte-identical (quickstart regression-checks this).
  - `publishStartOnce(workOrderId)` mirrors `publishCompletionOnce` using the shared helpers
    (`_orderLock`, `_getMetaData`/`_setMetaData`, `_pendingMessageId`, `_pendingAgeSeconds`,
    `_waitForLoopback`, `publishToTopic`): new markers `mqttStrtPending`/`mqttStrtSent`; same
    loopback timeouts/grace (10s pending verify, 120s grace, 15s post-publish). Eligibility: source
    gate **identical to COMP** (skip only when a source name is present and ≠ `ERP_MQTT`; absent source
    publishes). Decision history: implementation discovery found NULL-source local seed orders
    (`RCV-00001`/`RCV-O-00001`, evidence/test-orders.md) and a stricter positive gate was implemented
    first; at the implementation approval gate the requester explicitly chose COMP parity instead, so
    the gate was reverted to mirror `publishCompletionOnce` before first load.
    status must be `In Progress`/`Closed`, or a pending marker must already exist with status not
    `Scheduled`/`Released` (retry after external status moves).
  - **Deliberate deviation from COMP**: on a `publishToTopic` exception, `publishStartOnce` **keeps**
    the pending marker (COMP deletes it because its scan is status-based). For STRT the pending marker
    is the durable "start was initiated" record and the retry-scan key; deleting it would orphan a
    started order forever.
  - Retry: extend the existing timer entry (`retryPendingConfirmations`, 60s Gateway timer hook — no
    new hook) with a STRT scan after the COMP scan: candidates = `ERP_MQTT` orders in
    `In Progress`/`Closed` (proven `getProductionOrders` params, same shape as the COMP scan);
    attempt only those with a pending marker and no sent marker. Counts are logged separately
    (`STRT retry start/outcome`). The hook call from `startReceivingOrder` happens only after the
    verified `In Progress` reload, inside try/except like the `COMP` hook at `code.py:1139-1142`;
    any non-success is reported to the view as `strtStatus` (fail-soft, FR-005) and logged.
- **Rationale**: Reusing the loopback topic/tag (`ERP/Confirmations/...`, QoS 1) means no new Cirrus
  namespace, topic, or env config. The status-based candidate scan mirrors the proven COMP scan and
  needs no unverified API. Keeping the pending marker on publish exception is the minimal change that
  makes "started but never published" recoverable, which FR-004 requires ("including orders that have
  meanwhile progressed or closed"); legacy `Closed` orders without a pending marker are correctly
  skipped (no retroactive STRT).
- **Alternatives considered**: Metadata-by-name scan (`metaDataName` + `workOrderStatusList`, seen only
  in a `KANOA_SCRIPTS` vendor-example wrapper) — rejected: param support via `system.kanoa.order.*`
  from `kanoaCustomCore` is unverified and would cross the project boundary spec 009 removed; the
  status+marker scan uses only proven calls. Merging COMP/STRT publish bodies into one generalized
  function — rejected for this feature: parallel `publishStartOnce` reusing the existing shared helpers
  carries near-zero regression risk to the working COMP path, unlike refactoring its body. Fire-and-forget
  publish (let the timer do everything) — rejected: btnConfirm could then never warn accurately, and
  the normal happy path would gain up-to-60s ERP latency for no benefit; synchronous attempt with the
  COMP timeouts bounds worst-case click-to-navigation at roughly the same ~15–25s the COMP confirm
  already exhibits today. Omitting the empty `ReceivingOrderItems` block entirely — rejected: template-based
  ERP parsers plausibly expect the block skeleton; zero rows inside preserved blocks is the conservative
  reading of "header-only".

## R4 — Backend write eligibility after the transition exists (FR-008)

- **Decision**: `receiveOrder()` and `confirmOrderReceipt()` keep accepting `Scheduled` + `In Progress`
  exactly as today; `Released`, `Closed` (existing `ALREADY_CLOSED`), `Hold`, and all other statuses
  remain rejected. No tightening in this feature.
- **Rationale**: Caller inventory (verified): in the current UI, `receiveOrder()` has **no view callers**
  at all and `confirmOrderReceipt()` is called only from `training/receiveMaterial`'s confirm handler;
  the live receive path creates lots via the lot editor, not `receiveOrder`. After this feature the
  normal path always transits `In Progress` before any write, so retaining `Scheduled` acceptance is
  pure backward compatibility for stale sessions/bookmarks predating the change, with zero effect on
  the new flow. Tightening would add risk (any forgotten caller breaks) for no spec benefit — the spec
  only mandates rejecting `Closed`/`Hold`/others in writes, which already holds.
- **Alternatives considered**: Tighten writes to `In Progress`-only — rejected per above; revisit only
  if a future caller inventory shows `Scheduled` acceptance is reachable in a harmful way.

## R5 — Read-only mechanism on Receive Material and the lot editor

- **Decision**:
  - Page level (`training/receiveMaterial`, new `view.custom.readOnly`): `btnSubmit` visibility becomes
    an expr-struct transform (precedent: `numActualQty` enabled binding) = not-readOnly AND
    `orderLotCount > 0` AND tank selected; `numActualQty` enabled adds not-readOnly; `btnBack` unchanged.
  - Tank selector: the vendor tree selector (`kanoa/core/templates/selectors/tree/selector`) exposes
    **no enabled parameter** (verified: params are `values.{data,msgHandler,options,path,style,treePath}`;
    an `ia.display.view` has no `enabled` prop). So read-only for the tank is enforced functionally:
    `receivingTankSelected` handler returns early when read-only and reverts the visual selection via
    the existing `clearSelection` message (same mechanism its invalid-selection branch already uses);
    `tankAssetId` can therefore never change in review. A container style dim may be added only if the
    implementer verifies a style binding in Designer preview — the functional guard is the acceptance
    criterion, not cosmetics.
  - Lot editor (`components/lotOperationEditor`, the `kanoaCustomCore` copy already diverged by specs
    005/007/010): new optional param `readOnly` (default `false` = today's behavior for every embedder).
    When true: add `props.enabled = not readOnly` bindings to every mutation control lacking one
    (both sections' add/edit/delete/clear-selection buttons, `btnClear`, `btnSave`), extend the existing
    enabled transforms of `ddLotOperation`/`dateTimeInput` and the output add button, and add early-return
    guards (`if self.view.params.readOnly: return`) to all mutation button scripts, `saveLotOperation`,
    and the `sendOutputLotEvent`/`sendInputLotEvent`/`opAssetSelected` message handlers (defense in depth,
    including double-click/table paths). Tables stay enabled for review paging/selection (spec Q4 rejected
    disabling table interaction). `btnClose` stays enabled — in the embedded page it only clears the
    editor's own param and calls `closePopup('')`.
  - `components/outputLotEventEditor` is **not changed**: in read-only mode the editor guards prevent it
    from ever opening (add/edit are the only entry points, verified in both sections' button scripts).
- **Rationale**: Visibility bindings (`position.display`) on most editor buttons already encode
  selection-state rules; touching each of those transforms risks breaking specs 003–010 behavior,
  whereas additive `enabled` bindings + script guards layer read-only on without altering existing
  display logic. Default-false param keeps the vendor-shaped component contract for all other uses
  (verified: only `training/receiveMaterial` embeds this copy).
- **Alternatives considered**: Hiding mutation controls (`position.display=false` in review) — rejected
  by spec Q4 (disabled-but-visible). One container-level `pointer-events` wrap — rejected: unverified
  style-binding support on flex containers and it would also block table review scrolling. Passing
  `readOnly` into the output editor popup as well — rejected as unnecessary surface: unreachable when
  read-only; adding it would fork the spec 005/010 component further for defense against a path that
  cannot be opened.

## R6 — Test data provisioning and verification tooling

- **Decision**: Follow spec 011's verification model (no unit harness exists): JSON-parse every edited
  `view.json`/`resource.json`, Jython 2.7 compile-check edited script modules inside the Gateway
  container (ask the user before any Gateway restart, per repo convention), repo-diff guards
  (`git diff --stat` must show no `kanoaAPP`/`KANOA_SCRIPTS` paths), and manual end-to-end scenarios
  (`quickstart.md`) against disposable orders provisioned per scenario: ERP `Scheduled` via
  `tools/create-receiving-order.sh <fresh-number>`; other states (`Released`, `In Progress`, `Closed`,
  local vs ERP, null-source inventory check) by one-off, documented status adjustments of disposable
  orders through `system.kanoa.order.updateProductionOrderField` from the Designer/Gateway script
  console (manual evidence step, not committed code), existing-status searches first via
  `getProductionOrders`. Evidence is recorded under `specs/013-order-start-strt-review/evidence/`.
- **Rationale**: Prior specs (006/011) used exactly this mix — read-only order discovery, template-created
  MQTT orders, manual screen scenarios — because there is no automated MES fixture harness; inventing one
  is out of scope. Provisioning by status-setting a disposable copy avoids mutating seed orders
  (`0001`, `Rcv01`, …) that earlier quickstarts depend on.
- **Alternatives considered**: Seeding via SQL inserts — rejected: constitution API-first rule and
  schema-drift risk; status flips via the supported Kanoa API on disposable orders achieve the same
  states. Playwright QA additions (`ignition-kanoa-qa`) — deferred: that framework is read-only-first
  with a strict write-safety model; manual scenarios are the spec's verification path (tasks may note
  a future smoke addition).

## Constitution implications carried into the plan

- Principle VI: `startReceivingOrder` and the `publishStartOnce`/`buildStrtPayload` pair are new custom
  methods extending two already-approved modules (specs 001/008 and 011), and `readOnly` extends the
  already-customized lot editor copy beyond its spec 005/007/010 documented purpose. The plan records
  the renewed approval (native assets evaluated, names/locations, maintenance cost) **before** tasks/code.
- No other principle is stressed: all state lives in existing KanoaMES order metadata, hooks are the
  existing exported timer, and every source path is in `kanoaCustomCore` plus `README.md`.
