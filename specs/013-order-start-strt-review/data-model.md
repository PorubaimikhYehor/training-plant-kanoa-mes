# Data Model: Order Start on Confirm, STRT Notification, and Closed-Order Review

**Feature**: 013-order-start-strt-review | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

No new tables, columns, or env config. All state uses existing KanoaMES production-order fields and
production-order metadata via `system.kanoa.*` (constitution Principle IV).

## Entities

### Receiving Order (existing production order)

Read via `system.kanoa.order.getProductionOrders({'workOrderId': …, 'ignoreActualQty': True})`
(existing `_getOrder`). Fields used by this feature:

| Field | Meaning here | Rules |
|---|---|---|
| `workOrderId` | Stable MES key; lock key, marker key | Required; unparseable → NOT_ELIGIBLE |
| `workOrderName` | Business order number (`RcvngOrderNum` in STRT) | Required for STRT payload |
| `workOrderStatusName` | Canonical branch state | See state machine below; never taken from schedule row or nav params |
| `workOrderSourceName` | ERP gate input | COMP-identical gate (final decision at implementation approval gate; see evidence/test-orders.md): skip only when a source name is present and ≠ `ERP_MQTT`; absent/NULL source publishes (parity with `publishCompletionOnce`) |
| `workOrderStatusId` | Write target for the transition | Resolved by name via `getProductionOrderStates`; unresolved → fail-hard error, no STRT |
| `itemId`, `itemUnitId`, `reqdQty`, `dueDate`, `note` | Existing summary/display fields | Unchanged (`_orderSummary`) |

### Order Start Transition (action, not a stored entity)

Performed by `custom.ops.receiving.startReceivingOrder(workOrderId, authUser)` under `_acquireOrderLock`:

1. Resolve acting user (`getAuthenticatedUserId`); failure → `AUTHENTICATION_ERROR`, no writes.
2. Reload order; missing → `NOT_ELIGIBLE`.
3. Branch on canonical `workOrderStatusName`:
   - `Scheduled`/`Released` → write `In Progress` (`updateProductionOrderField`), reload, verify
     `workOrderStatusName == 'In Progress'`; any failure → error result, no navigation, no STRT.
     On verified success call the STRT hook (its failure never rolls the transition back).
   - `In Progress` → `transitioned=false`, no write, no STRT.
   - `Closed` → `accessMode='review'`, no write, no STRT.
   - other (incl. `Hold`, `Completed`) → `NOT_ELIGIBLE`, no write, no STRT.
4. Return envelope (existing `makeResult` shape):
   `data = {workOrderId, orderNumber, order:<summary>, accessMode:'edit'|'review',
   transitioned:bool, strtStatus:'SENT'|'PENDING'|'ALREADY_SENT'|'SKIPPED_NOT_ERP'|'NONE'}`.

### Access Mode (derived, per Receive Material load)

| Canonical status at load | `getReceivingOrder` result | `accessMode` | Receive Material behavior |
|---|---|---|---|
| `In Progress` | `SUCCESS` | `edit` | Exactly as today |
| `Closed` | `SUCCESS` | `review` | Header + received lots visible; Confirm hidden; tank/Actual Qty/lot mutations disabled; Back only |
| `Scheduled` / `Released` | `NOT_ELIGIBLE` ("return to schedule and Confirm to start") | — | "No eligible order" error state; no editing |
| other / missing | `NOT_ELIGIBLE` (existing messages) | — | "No eligible order" error state; no editing |

### Start Confirmation — STRT (message, spec 011 family)

Header-only `RECEIVECONF`, header `Status=STRT`, zero item rows; full contract in
[contracts/receiveconf-strt-outbound.md](contracts/receiveconf-strt-outbound.md).
Key attributes: `MessageID` (stable across retries of one start), `RcvngOrderNum = workOrderName`,
pending/sent lifecycle below. Correlation is by `RcvngOrderNum` only (spec 011 decision).

### Start Markers (production-order metadata)

Written via the existing metadata helpers (`_getMetaData`/`_setMetaData`/`_deleteMetaData` in
`custom.erp.mqtt`, same mechanism as `mqttCompPending`/`mqttCompSent`):

| Metadata name | Value format | Written when | Read by |
|---|---|---|---|
| `mqttStrtPending` | `messageId|epochMillis` (identical format to COMP) | Inside `publishStartOnce` before first publish attempt; **kept** if publish raises (deviation from COMP, see research R3) or is loopback-unconfirmed | `publishStartOnce`, STRT retry scan |
| `mqttStrtSent` | Same `messageId|epochMillis` string | Only after loopback observation of the STRT payload | All STRT entry points (skip/already-sent), retry scan |

Rules: never reuse `mqttComp*` markers for STRT or vice versa; sent wins over pending; a pending
marker younger than the COMP-identical 120s grace is not republished (loopback re-checked first);
marker write failure → explicit logged error with order id (operator warning at start time; no
silent success claim).

## State transitions

```
                 btnConfirm (canonical reload, order lock)
  Scheduled ──────────────┐
     Released ────────────┴──► In Progress ──(existing confirm/close)──► Closed
                                  ▲    │                                    ▲
                 (resume: open,   │    └──────── STRT pending ──retry──► STRT sent
                  no write)       │                                         │
                                  └──────────── review (read-only) ─────────┘

  Hold / Completed / Draft / other ──► BLOCKED from every entry path (no transitions)
  Closed ──► In Progress is FORBIDDEN on every path (no resurrection)
```

`STRT` lifecycle per order: `none → pending (messageId minted) → sent (loopback-verified)`.
`none` is also the terminal state for non-ERP orders and for orders closed before this feature
(no retroactive STRT). Retry scan candidates: orders with source `ERP_MQTT` (gate), status
`In Progress` or `Closed`, `mqttStrtPending` present, `mqttStrtSent` absent.

## Validation rules (from spec FRs)

- Branching, mode derivation, and STRT eligibility ALWAYS use reloaded canonical status (FR-001/FR-007).
- Transition write requires: authenticated resolvable user, resolvable `In Progress` status id,
  existing order in `Scheduled`/`Released`, and post-write reload verification (FR-002).
- Writes (`receiveOrder`, `confirmOrderReceipt`) keep today's eligibility (`Scheduled`/`In Progress`
  accepted; `Closed` → `ALREADY_CLOSED`/rejected; all else rejected) — research R4.
- STRT requires source gate pass + post-start status (`In Progress`/`Closed`, or pending marker with
  status not `Scheduled`/`Released`) + at least the order number; no lots are required (unlike COMP).
- Every mutating path logs start/outcome with `workOrderId`/`workOrderName` (+`MessageID` for STRT)
  via the existing named loggers, without secrets (FR-005/FR-010/FR-012).
