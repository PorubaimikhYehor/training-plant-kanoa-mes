# Feature Specification: Order Start on Confirm, STRT Notification, and Closed-Order Review

**Feature Branch**: `013-order-start-strt-review`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Operator select the order on the training/receivingOrdersSchedule screen and click btnConfirm: opt 1. order status 'Scheduled' or 'Released': change order status to 'In Progress', send starting message to ERP, open next page training/receiveMaterial with full functionality; opt 2: order status 'In Progress' or 'Hold': open next page training/receiveMaterial with full functionality; opt 3: order status 'Closed': open next page training/receiveMaterial. user can change nothing. just review. user can use button 'Back' only, 'Confirm' is not shown."

## Clarifications

### Session 2026-12-17

All load-bearing choices were resolved with the requester before specification. The decisions are recorded here for traceability:

- **Q1**: STRT payload/scope — **header-only** `RECEIVECONF` with header `Status=STRT`, **no item rows**, published **only for `ERP_MQTT`-sourced orders** (same source identification as the Stage 1 `COMP` gate in spec 011), on the same confirmations topic/QoS and loopback machinery. Non-ERP (local/manual) orders change status only; no message is published for them.
- **Q2**: STRT failure handling — **fail-soft**. If the STRT publish fails or is not loopback-confirmed, the order still becomes `In Progress` and the operator still navigates to Receive Material (with a warning). The STRT stays pending and is retried automatically until confirmed.
- **Q3**: `Hold` — **ignored for now / out of scope** in this feature. This overrides Opt 2 as originally worded (which grouped `Hold` with `In Progress`). A `Hold` order is blocked like every other unlisted status: no navigation, no status change, no STRT. Any `Hold` handling is deferred future work.
- **Q4**: `Closed` read-only UI — edit controls are **disabled but kept visible** (destination-tank selector, Actual Qty, lot editor add/edit/delete); the **Confirm button is not shown**; only **Back** is usable. Backend writes for `Closed` remain rejected (defense in depth).
- **Q5**: Other statuses (`Completed`, `Draft`, `Hold`, anything unlisted) are **blocked**: stay on the schedule with a clear error, no navigation/status change/STRT. Opening Receive Material directly (bypassing btnConfirm) resolves from canonical order status the same way.

## Context

The Training Plant receiving workflow today lets an operator pick a scheduled order and open Receive Material, but the order's status never changes at that moment, ERP is told nothing when work starts, and a `Closed` order cannot be opened for review at all. This feature makes the schedule's Confirm action the single, status-aware entry point:

- `Scheduled`/`Released` → start work: status becomes `In Progress`, ERP is notified once (`STRT`, ERP orders only), Receive Material opens fully editable.
- `In Progress` → resume work: Receive Material opens fully editable, nothing else changes.
- `Closed` → review only: Receive Material opens read-only, Back only, Confirm not shown.

ERP start notification (`STRT`) was deliberately deferred in spec 011 (Stage 1 sent `COMP` completion only, once per order, from the moment an order is closed). This feature adds the start half of that protocol without changing `COMP`: a header-only `STRT` with the same once-only, loopback-verified, auto-retried discipline.

### Verified current state (basis for the requirements below)

- `btnConfirm` on `training/receivingOrdersSchedule` today only loads the order (rejecting everything except `Scheduled`/`In Progress`) and navigates to `training/receiveMaterial` passing `{workOrderId, scheduleBlockId, order, scheduledStart, orderNotes}`. No status write, no ERP publish. Its visibility is security-based (`canConfirm`); that model is unchanged by this feature.
- The schedule table already lists orders in `Scheduled`, `Released`, `Closed`, `In Progress`, `Hold`, and `Completed` (status filter), so every status in this spec can be selected today — most currently just fail eligibility.
- `custom.ops.receiving`: `getReceivingOrder()` accepts only `Scheduled`/`In Progress`; `receiveOrder()` and `confirmOrderReceipt()` accept only `Scheduled`/`In Progress` (the latter returns `ALREADY_CLOSED` for `Closed`, closes via `updateProductionOrderField`, then publishes `COMP`).
- `training/receiveMaterial` today: `btnSubmit` ("Confirm") confirms/closes the order (publishing `COMP`); `btnBack` returns to the schedule. Editable: embedded lot operation editor (add/edit lots), destination-tank selector, Actual Qty field. No read-only mode exists. Its startup trusts a passed-in order object and only re-loads eligibility when none was passed.
- `custom.erp.mqtt` (spec 011): `publishCompletionOnce()` is the reliability pattern to mirror — per-order locking, `ERP_MQTT` source gate, pending/sent order-metadata markers keyed by a stable `MessageID`, publish-then-loopback-verify before marking sent, and a Gateway timer retry scan. Its payload builder hard-codes `Status=COMP` and at least one item row, so a header-only `STRT` variant is needed and must not alter `COMP` output.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Starting a Scheduled or Released order (Priority: P1)

An operator selects a `Scheduled` or `Released` order on the schedule and clicks Confirm. Work on the order officially starts: its status becomes `In Progress`, ERP is sent exactly one start notification for ERP-sourced orders, and Receive Material opens fully editable with the order showing `In Progress`.

**Why this priority**: This is the core of the request (Opt 1). Without the status transition there is no reliable "work has started" signal in MES, and without the notification ERP cannot track the order lifecycle from its side.

**Independent Test**: With test orders in `Scheduled` and in `Released` (one ERP-sourced, one local), click Confirm on each: both become `In Progress` (verified by reloading) and open editable; exactly one header-only `STRT` per ERP order appears on the confirmations topic and none for the local order.

**Acceptance Scenarios**:

1. **Given** a `Scheduled` order, **When** the operator selects it and clicks btnConfirm, **Then** the order status is persisted as `In Progress`, Receive Material opens editable showing `In Progress`, and (ERP-sourced) exactly one header-only `STRT` is pending or sent.
2. **Given** a `Released` order, **When** btnConfirm is clicked, **Then** the same outcomes as scenario 1 apply.
3. **Given** a non-ERP (local/manual) `Scheduled` order, **When** btnConfirm is clicked, **Then** the status becomes `In Progress` and Receive Material opens editable, and no STRT is published.
4. **Given** the order's status changed between selection and click (already started by another operator, or since becoming `Closed`/other), **When** btnConfirm is clicked, **Then** MES acts on the canonical current status only — it never overwrites a `Closed` (or other) order back to `In Progress`, and a second starter never produces a second STRT.
5. **Given** the `In Progress` status cannot be resolved, or the acting user cannot be resolved, or the status write/reload verification fails, **When** btnConfirm is clicked, **Then** an actionable error is shown, the operator stays on the schedule, no navigation occurs, no STRT is published, and the failure is logged.

---

### User Story 2 - Resuming an In Progress order (Priority: P1)

An operator selects an `In Progress` order and clicks Confirm. Receive Material opens with full functionality exactly as today — no status change, no new start notification — so paused or multi-session receiving simply continues.

**Why this priority**: Opt 2. Operators routinely leave and return to an order; resuming must be a no-op for status and ERP messaging, or duplicate starts would corrupt ERP's view.

**Independent Test**: Open an `In Progress` order with received lots via btnConfirm: all editing/confirming works as today, status is unchanged afterwards, and no `STRT` is published by the opening.

**Acceptance Scenarios**:

1. **Given** an `In Progress` order with received lots, **When** btnConfirm is clicked, **Then** Receive Material opens editable (lots, tank, Actual Qty, Confirm all usable) and closing it still behaves exactly as today, including the single `COMP`.
2. **Given** an `In Progress` order whose STRT is still pending from User Story 1, **When** it is re-opened via btnConfirm, **Then** no duplicate STRT is sent; the pending notification keeps its stable identity and completes via the retry mechanism.

---

### User Story 3 - Reviewing a Closed order (Priority: P1)

An operator selects a `Closed` order and clicks Confirm. Receive Material opens read-only for review: the order header and its received lots can be inspected, every edit control is disabled (but visible), the Confirm button is not shown, and Back is the only action.

**Why this priority**: Opt 3. Closed orders are the audit trail for what was received; operators and supervisors need to inspect them without any risk of altering a finished order.

**Independent Test**: Open a `Closed` order with received lots via btnConfirm and directly: header and lots are visible, Confirm is absent, tank/Actual Qty/lot editing are disabled, Back returns to the schedule, and the order is byte-identical afterwards (status, lots, quantities unchanged, no new ERP messages).

**Acceptance Scenarios**:

1. **Given** a `Closed` order with received lots, **When** btnConfirm is clicked, **Then** Receive Material opens showing the header (status `Closed`) and received lots, with Confirm not shown, tank selector / Actual Qty / lot add-edit-delete disabled, and Back enabled.
2. **Given** a `Closed` order opened directly (URL/parameters claiming edit access or carrying a stale order object), **When** Receive Material loads, **Then** canonical `Closed` status still forces read-only review.
3. **Given** a `Closed` order in review, **When** any write path behind the UI is invoked, **Then** it is rejected (a closed order cannot receive material or be re-confirmed) and nothing is changed or re-published.

---

### User Story 4 - Start notification survives broker failures, exactly once (Priority: P2)

When an ERP order is started while the ERP connection is unavailable, the operator's work is not blocked: the order is `In Progress`, Receive Material opens, a warning is shown, and the start notification is retried automatically until it is delivered once — never twice, even across restarts and repeated Confirm clicks.

**Why this priority**: Spec 011 established that this transport can fail silently (a publish can appear to succeed while disconnected); `STRT` must inherit the same guarantees or ERP and MES will drift apart whenever the broker hiccups.

**Independent Test**: Start an ERP `Scheduled` order with the broker stopped: order is `In Progress`, screen opens editable, warning shown. Restore the broker: exactly one `STRT` appears with no operator action, and a subsequent Gateway restart plus repeated btnConfirm clicks produce no second `STRT` (and no second `COMP` later at close).

**Acceptance Scenarios**:

1. **Given** the broker is unavailable during the Scheduled/Released → In Progress transition, **When** btnConfirm is clicked, **Then** the operator still reaches editable Receive Material, a warning is shown, and the STRT remains pending.
2. **Given** a pending STRT and the broker restored, **When** the automatic retry runs, **Then** exactly one `STRT` is published and marked sent only after loopback confirmation, reusing the same message identity across attempts.
3. **Given** a sent STRT, **When** the order is re-opened, re-confirmed, or the Gateway restarts and retries run, **Then** no second STRT (and no second COMP at close) is ever published for that order.

---

### Blocked and boundary cases (apply to every entry path)

- No row selected on btnConfirm: existing "select an order first" error, stay on the schedule.
- `Hold`, `Completed`, `Draft`, or any status other than `Scheduled`/`Released`/`In Progress`/`Closed`: stay on the schedule with a clear not-eligible error; no navigation, no status change, no STRT. (`Hold` is explicitly deferred per Q3.)
- Order deleted/missing between schedule load and click: clear error, stay on schedule, logged.
- Direct open of Receive Material for a non-`Closed` ineligible order: existing "No eligible order was selected" error state, no editing possible.
- A `Closed` order must never be moved back to `In Progress` by any path in this feature, including races between two operators.

### Edge Cases

- Concurrent Confirm clicks by two operators on the same `Scheduled` order: exactly one transition and at most one STRT; the other operator lands on the now-`In Progress` order (or a clear message), never a duplicate start.
- Double-click / impatient re-click of btnConfirm: idempotent; second click behaves as resume (User Story 2).
- Order fully received but not yet closed (`In Progress`, nothing remaining): existing receive-blocking messages still apply; opening and review of lots remain possible, and Confirm-to-close behavior is unchanged.
- STRT pending while the order is later closed before the retry succeeds: the pending STRT still completes exactly once; `COMP` at close is unaffected and is not a substitute for `STRT`.
- Order source neither clearly `ERP_MQTT` nor clearly local (missing source record): treated consistently with the spec 011 `COMP` source gate — see Assumptions; the plan must confirm there are no live orders in this state or decide their handling explicitly.
- The acting user is not signed in / not resolvable in Kanoa: start is refused with an actionable error before any write (existing authenticated-user resolution rules apply).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On btnConfirm, MES MUST reload the canonical order by its stable key and branch solely on that status: `Scheduled`/`Released` → start, `In Progress` → open editable, `Closed` → open read-only review, anything else (incl. `Hold`) → block with an error and no side effects. The status shown on the selected schedule row MUST NOT be trusted for this decision.
- **FR-002**: For `Scheduled`/`Released`, MES MUST persist status `In Progress` server-side under the authenticated acting user, guarded so concurrent starters cannot double-start, and MUST verify the new status by reloading before navigating or notifying ERP. If the status cannot be resolved, the user cannot be resolved, or the write/verification fails, MES MUST stay on the schedule with an actionable error, MUST NOT navigate, and MUST NOT publish STRT (the status transition itself is fail-hard).
- **FR-003**: For ERP-sourced (`ERP_MQTT`) orders only, the start transition MUST publish exactly one header-only `STRT` confirmation: `RECEIVECONF` envelope, header status `STRT`, order number = the order's business key, a generated message identity, preserved header metadata blocks, and zero item rows, to the already-configured confirmations destination. Non-ERP orders MUST NOT publish STRT. The existing `COMP` message on close MUST remain unchanged.
- **FR-004**: STRT once-only discipline MUST mirror `COMP`: a per-order pending marker (stable message identity) is recorded before publishing, a sent marker is recorded only after the published payload is observed back on the confirmations loopback, and unconfirmed attempts are retried automatically by the existing retry timer reusing the same identity — including for orders that have meanwhile progressed or closed. Repeated opens, re-clicks, retries, and Gateway restarts MUST NOT produce a second STRT.
- **FR-005**: STRT publish failure or non-confirmation MUST NOT block the operator (fail-soft): the order stays `In Progress`, Receive Material still opens editable, a warning is surfaced, and start/outcome are logged with order identifiers, message identity, and marker state (never credentials).
- **FR-006**: `In Progress` orders MUST open with full current functionality and MUST NOT change status or initiate a new STRT on open; a still-pending STRT from the original start MUST be left to the retry mechanism without duplication.
- **FR-007**: `Closed` orders MUST open in a read-only review mode determined from canonical status at load time (not from navigation parameters alone): order header and previously received lots are visible; the Confirm button MUST NOT be shown; tank selection, Actual Qty, and all lot add/edit/delete affordances MUST be disabled but visible; Back MUST remain usable. No status change and no STRT/COMP re-send may occur in review.
- **FR-008**: Write operations behind the UI MUST reject `Closed` orders (review is display-only), MUST accept `In Progress` exactly as today, and MUST NOT regress for `Scheduled` orders reached by any existing path (the plan MUST state, after a caller inventory, whether `Scheduled` remains write-eligible once starting is explicit, or is tightened — `Closed`, `Hold`, and all other statuses MUST be rejected).
- **FR-009**: `Hold` and every status other than `Scheduled`/`Released`/`In Progress`/`Closed` MUST be blocked on both btnConfirm and direct Receive Material access: clear operator error, no navigation into editing, no status change, no STRT, failure logged with order identifiers.
- **FR-010**: Missing/deleted orders, unresolved acting users, missing `In Progress` status configuration, and marker read/write failures MUST fail explicitly with actionable operator messages and logs (no silent swallowing, no partial side effects beyond a safely-retried pending STRT).
- **FR-011**: Existing receiving behavior MUST be preserved: schedule loading/filtering and btnConfirm permission visibility, lot editor received-lots display, due-date and item-prefill displays, receive/transfer semantics, and confirm-to-close with exactly one `COMP`.
- **FR-012**: All MES reads/writes MUST go through supported KanoaMES APIs (no direct SQL); all mutating paths MUST be idempotent under retries and MUST log start and outcome per the project's named-logger conventions without exposing secrets.

### Key Entities *(include if feature involves data)*

- **Receiving Order (MES production order)**: The order being started/resumed/reviewed; key attributes are its stable id, business order number, current status (`Scheduled`/`Released`/`In Progress`/`Closed`/other), source (ERP vs local), item/quantity/unit and due date already shown today.
- **Order Start Transition**: The one-time act of moving an order from `Scheduled`/`Released` to `In Progress`, performed by an identified acting user and verified by reload; occurs at most once per order.
- **Start Confirmation (STRT)**: The header-only ERP message emitted by that transition for ERP-sourced orders; key attributes are its message identity, order number, pending/sent lifecycle, and exactly-once guarantee. Distinct from the existing `COMP` completion confirmation.
- **Access Mode (edit vs review)**: Derived at Receive Material load from canonical status — `edit` for `In Progress` (and post-start orders), `review` for `Closed`; controls which buttons/fields are shown or enabled. Never taken from navigation parameters alone.
- **Start Markers**: Per-order persisted pending/sent indicators for `STRT` (analogous to the existing `COMP` markers), surviving restarts and driving automatic retry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of `Scheduled` and `Released` test orders (ERP and local) clicked on btnConfirm exactly once end up `In Progress` and open editable on Receive Material; a second click/second operator produces zero additional transitions and zero additional STRTs.
- **SC-002**: 100% of ERP-sourced starts produce exactly one header-only `STRT` (status `STRT`, correct order number, zero item rows) observable on the confirmations destination; 0 STRTs are produced for local orders on start.
- **SC-003**: With the broker unavailable at start time, 100% of affected operators still reach editable Receive Material, and exactly one `STRT` per affected order is delivered after broker recovery with no operator action; across a Gateway restart and ten repeated retries, zero orders receive a duplicate STRT or COMP.
- **SC-004**: In 100% of `Closed` openings (via btnConfirm and via direct access), Confirm is absent, all edit controls are disabled, header and received lots are visible, Back works, and zero writes, status changes, or ERP messages result.
- **SC-005**: 100% of `Hold`/`Completed`/other-status, missing-order, and no-selection attempts produce zero navigation, zero status changes, and zero publishes, each with a clear operator-visible error.
- **SC-006**: The pre-existing workflow passes regression unchanged: receiving lots, closing an order produces exactly one `COMP` with per-lot rows, and received-lot display, due date, and item prefill behave as before.

## Assumptions

- ERP expects the `STRT` family exactly as decided in Q1 (header-only, same confirmations destination and template metadata conventions as `COMP`); no ERP-side change is in scope beyond consuming the new header status.
- The `STRT` source gate mirrors spec 011's `COMP` gate (identified `ERP_MQTT` orders publish; positively non-ERP orders do not). Orders with a missing source record are assumed not to exist in live data; the plan MUST verify this or explicitly decide their handling before implementation (recorded as a research/clarify item, not a blocker for this spec).
- The STRT retry candidate set is "any order with a pending start marker", regardless of later status (including `Closed`), scanned by the existing timer mechanism; the plan must confirm a scan method exists within the no-direct-SQL constraint (as the `COMP` scan does) or propose the minimal compliant alternative.
- Test orders in each status (`Released`, `Scheduled`, `In Progress`, `Closed`; ERP-sourced and local) can be provisioned as disposable data without disturbing seed orders relied on by specs 001–012 quickstarts; the plan/quickstart must state how.
- The `In Progress` production-order status exists in the installed Kanoa configuration (it is already used by the current workflow); if it cannot be resolved at runtime the feature fails explicitly per FR-002 rather than inventing a status.
- Existing authentication/permissions are reused unchanged: whoever can currently see and use btnConfirm can start/resume/review; no new roles are introduced.
- Client-specific implementation stays in the `kanoaCustomCore` project surface already established by specs 001–011 (receiving module, ERP MQTT module, training views, lot editor copies), using `system.kanoa.*` APIs only; vendor projects remain untouched. Any new custom method follows the constitution's approval recording in the plan phase.

## Out of Scope

- `Hold` handling of any kind (deferred per Q3), `Completed`/`Draft` flows.
- STRT item rows, quantities, or lot data; STRT for non-ERP orders.
- Changes to inbound `RECEIVESCHED` handling, `COMP` content/semantics, broker/topics/credentials configuration, schedule table loading, or permission model.
- Editing a `Closed` order through any path, including supervisor override.
