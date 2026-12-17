# Implementation Plan: Order Start on Confirm, STRT Notification, and Closed-Order Review

**Branch**: `013-order-start-strt-review` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/013-order-start-strt-review/spec.md`

## Summary

Make the schedule's `btnConfirm` the single status-aware entry to receiving: `Scheduled`/`Released`
orders transition to `In Progress` server-side (locked, authenticated, reload-verified) and, for
`ERP_MQTT` orders only, emit exactly one header-only `RECEIVECONF`/`STRT` start confirmation through
the spec 011 once-only loopback machinery (new `mqttStrtPending`/`mqttStrtSent` markers, existing
60s retry timer extended, fail-soft at click time); `In Progress` opens unchanged; `Closed` opens in a
new read-only review mode (Confirm hidden, tank/Actual Qty/lot-editor mutations disabled, Back only)
derived from canonical status at Receive Material load. All other statuses block. Research decisions
R1–R6 in [research.md](research.md) ground every element below in the current code.

## Technical Context

**Language/Version**: Jython 2.7.4 inside Ignition 8.3.10 (Gateway + Perspective session scope); compile checks use the Gateway's Jython, not Python 3. New view bindings/scripts follow the existing tab-indented, docstringed (`Args`/`Returns`/`Updated`) conventions (Principle III).

**Primary Dependencies**: Ignition 8.3.10; KanoaMES 1.15.11 (`system.kanoa.order.*` status/metadata APIs, `system.kanoa.lot.*`); Cirrus Link MQTT Engine already deployed by spec 011 (server `Chariot SCADA`, confirmations custom namespace + loopback tag, QoS 1) — **no new module, topic, namespace, hook, or env var is added**; the existing Gateway timer hook is extended, not created.

**Storage**: KanoaMES SQL Server via `system.kanoa.*` only — production-order row (status write) and production-order metadata (`mqttStrtPending`/`mqttStrtSent`, same format/mechanism as the spec 011 COMP markers). No new tables, no direct SQL.

**Testing**: No automated unit-test harness exists for Gateway/Perspective code. Verification = JSON-parse of edited views, Jython 2.7 compile inside the Gateway container, repo-diff guards, and the manual end-to-end scenarios in [quickstart.md](quickstart.md) against disposable orders (V1–V8), including rerun/restart idempotency proofs. Gateway restarts and broker stops require explicit user approval first (repo convention).

**Target Platform**: Linux Docker Compose local development stack (Ignition 8.3.10, SQL Server 2022, Mosquitto); Perspective client screens `training/receivingOrdersSchedule`, `training/receiveMaterial`, embedded `components/lotOperationEditor`.

**Project Type**: Ignition/Perspective client customization in `kanoaCustomCore` only: two Gateway script modules (`custom.ops.receiving`, `custom.erp.mqtt`) plus three exported Perspective views.

**Performance Goals**: Start click completes (transition + STRT attempt + navigation) within the same bound the existing COMP confirm already exhibits (~15s loopback wait, ~25s worst case with a stale pending marker); pending STRT delivered within ~2 retry-timer cycles (≈2–3 min) of broker recovery (SC-003). No stricter latency target.

**Constraints**: Fail-soft STRT (never block the operator), fail-hard status transition (no navigation/no STRT on failure); `COMP` byte/behavior-identical; `kanoaAPP`/`KANOA_SCRIPTS` untouched; no direct SQL; no secrets in logs/files; gateway-churn files not committed; view edits update sibling `resource.json` signatures; ask before Gateway restart.

**Scale/Scope**: One receiving plant, low order volume (timer scans are dataset-sized like the existing COMP scan); three status branches + blocked set; exactly one STRT per ERP order; `Hold`/other statuses, non-ERP STRT, STRT item rows, and Closed editing explicitly out of scope.

**Resolved in Phase 0** (see [research.md](research.md)): R1 server-side `startReceivingOrder` in `custom.ops.receiving` under the existing per-order lock with reload verification; R2 widened `getReceivingOrder` access modes + always-canonical Receive Material load; R3 header-only `buildStrtPayload`/`publishStartOnce` mirroring COMP helpers incl. its source gate (positive-gate variant tried first at implementation, then reverted to COMP parity on the requester's explicit decision — see research R3/evidence), pending-kept-on-exception and a pending-keyed timer scan; R4 write eligibility unchanged (`Scheduled`+`In Progress`); R5 `readOnly` param + enabled bindings + script guards on the lot editor, handler-guarded tank selector (vendor selector has no enabled param), unreachable output editor in review; R6 disposable-order provisioning and spec 011-style verification. No `NEEDS CLARIFICATION` items remain.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Assessment |
|---|---|---|
| I. Version-Controlled Gateway State | Must pass | PASS (pre-design): every change is to exported, version-controlled files — 2 script modules, 3 views with `resource.json` signature updates, `README.md`; pinned modules/topics/env unchanged; verification evidence in `quickstart.md`/`evidence/`. |
| II. Respect Ignition Project Boundaries | Must pass | PASS (pre-design): all edits inside `kanoaCustomCore` (its `training/*` views, its `components/lotOperationEditor` copy already diverged by specs 005/007/010, its two custom script modules); `kanoaAPP` and `KANOA_SCRIPTS` untouched; no inherited resource duplicated; the vendor tree selector is guarded from the custom page, not modified. |
| III. Jython 2.7 and Ignition API Compatibility | Must pass | PASS (pre-design): Jython 2.7 syntax only (no py3 constructs, matching `except Exception, exc:` idiom already in these modules); `system.kanoa.*` + existing Cirrus publish/loopback helpers; tabs, lowerCamelCase, Args/Returns/Updated docstrings. |
| IV. API-First, Idempotent Data Operations | Must pass | PASS (pre-design): status write via `updateProductionOrderField` (precedent at `receiving/code.py:1129`), status-id resolution via `getProductionOrderStates`, markers via metadata APIs; validate-before-write and reload-verify; ordered-lock idempotency; explicit errors; no SQL. |
| V. Verifiable, Observable Changes (non-negotiable) | Must pass | PASS (pre-design): named loggers (`custom.ops.receiving`, `custom.erp.mqtt`) log start/outcome with order + MessageID, no secrets; Jython compile + JSON parse + diff guards + V1–V8 rerun/restart scenarios. |
| VI. Kanoa-First, No Custom Components or Methods (non-negotiable) | Must pass | PASS with the recorded approval below: native Kanoa APIs cover every MES operation; new/changed custom surface is limited to extensions of two already-approved modules and an additive param on an already-customized editor copy. |

Post-design re-check (after Phase 1): all six principles PASS. Gate violations: none. The `tasks` phase
must re-confirm the Principle VI approval record is present before any code is written, and deviation
notes (publish-exception marker retention, `getReceivingOrder` narrowing for `Scheduled`/`Released`
direct opens, deprecated-view impact) recorded in research R2/R3 are carried into implementation.

### Principle VI Approval Record (required before code is written)

**Request**: Approve (a) one new custom method in the approved `custom.ops.receiving` module,
(b) one new publisher + payload builder method in the approved `custom.erp.mqtt` module, and
(c) an additive `readOnly` param + guards on the already-customized `components/lotOperationEditor` copy.

**Requirement**: Status-aware order entry (start/resume/review/block) on btnConfirm, a once-only
header-only STRT to ERP on start, and a read-only review mode for Closed orders — none of which any
native Kanoa/Perspective capability provides.

**Native assets evaluated and why insufficient**:
- `system.kanoa.order.getProductionOrderStates` / `updateProductionOrderField` / metadata APIs —
  sufficient and used for the transition, verification, and markers, but they know nothing about the
  receiving workflow's branch rules, per-order locking, authenticated acting user, or ERP notification.
  (The vendor scheduler views do flip statuses inline, but that is embedded vendor view logic, not a
  reusable API, and copying it into the schedule view would violate the no-business-logic-in-views rule.)
- `system.cirruslink.engine.publish` + spec 011 loopback namespaces — sufficient for transport and
  already used; they cannot express the STRT gate, pending/sent lifecycle, or retry scan.
- Vendor `lotOperationEditor` (kanoaAPP) / tree selector — verified to expose **no read-only/enabled
  mode** (editor params enumerate no such flag; tree selector params have no enabled option), and
  `kanoaAPP` must not be edited. The `kanoaCustomCore` editor copy (already diverged by specs 005/007/010)
  is therefore extended additively with a default-off param.
- Perspective native bindings (`props.enabled`, `position.display`, script transforms) — used for all
  page-level read-only behavior; they cannot by themselves enforce canonical-status modes, which is
  why the mode is computed server-side (`getReceivingOrder`) and merely rendered by bindings.

**Proposed names and locations** (all minimal extensions of approved modules, delegating to `system.kanoa.*`):
- `custom.ops.receiving.startReceivingOrder(workOrderId, authUser)` — locked canonical branch, verified
  transition, STRT hook, access-mode result (`.../custom/ops/receiving/code.py`).
- `custom.erp.mqtt.publishStartOnce(workOrderId)` + `buildStrtPayload(order, metadata, messageId)` (+ a
  COMP-preserving `status` parameter on `buildReceiveconf`) — STRT gate/markers/loopback/retry, timer scan
  extension in the existing `retryPendingConfirmations`
  (`.../custom/erp/mqtt/code.py`).
- `components/lotOperationEditor` `params.readOnly=false` + enabled bindings/script guards
  (`.../views/components/lotOperationEditor/view.json`), bound from `training/receiveMaterial`.

**Ongoing maintenance cost**: The STRT header contract must track spec 011's template if ERP changes it;
the lot-editor fork gains one more documented delta to carry across KanoaMES upgrades (merge checklist in
spec 010's verification notes already covers this copy); the widened `getReceivingOrder` contract must be
rechecked if new callers appear. No new component, project, dependency, or table is created.

**Approval**: Requested and granted in the feature session (2026-12-17) as part of the agreed approach —
the requester decided the STRT payload/failure/read-only semantics (spec 011-style Clarifications Q1–Q5)
and directed the feature to proceed to spec/plan; recorded here before implementation per Principle VI.

## Project Structure

### Documentation (this feature)

```text
specs/013-order-start-strt-review/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── receiveconf-strt-outbound.md
│   └── receiving-access-and-views.md
├── checklists/
│   └── requirements.md  # from /speckit-specify
├── evidence/            # created during implementation verification (quickstart)
└── tasks.md             # Phase 2 output (/speckit-tasks, NOT created here)
```

### Source Code (repository root)

```text
README.md                                                                  # STRT now implemented (Stage 2): MQTT section updated
services/ignition/projects/kanoaCustomCore/
├── ignition/script-python/custom/ops/receiving/code.py                    # startReceivingOrder + widened getReceivingOrder
├── ignition/script-python/custom/erp/mqtt/code.py                         # buildStrtPayload, publishStartOnce, retry-scan extension, Generalized buildReceiveconf(status)
└── com.inductiveautomation.perspective/views/
    ├── training/receivingOrdersSchedule/{view,resource}.json              # btnConfirm → startReceivingOrder + toasts
    ├── training/receiveMaterial/{view,resource}.json                      # canonical load, custom.readOnly, control matrix, tank guard
    └── components/lotOperationEditor/{view,resource}.json                 # params.readOnly, enabled bindings, script guards
```

Explicitly untouched: `components/outputLotEventEditor`, `training/pendingTransfers`, deprecated
schedule copies, all `kanoaAPP`/`KANOA_SCRIPTS` resources, Cirrus exported config, Compose, `.env.example`
(no new env vars).

**Structure Decision**: Client-specific behavior stays entirely in the `kanoaCustomCore` surface established
by specs 001–011 — the same two script modules and the training/editor views — with ERP transport reused
as-is from spec 011. This keeps the feature reviewable as five edited resources plus docs, with the COMP
path provably unchanged.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| New custom methods `startReceivingOrder` + `publishStartOnce`/`buildStrtPayload`, and extending the approved receiving/mqtt modules (Principle VI) | Canonical locked branch + verified transition + STRT gate/once-only/retry are ERP-and-workflow semantics no native API expresses | View-script branching duplicates transition logic without the order lock or authenticated-user handling; Cirrus namespaces alone cannot express status branches, markers, or retry; writing STRT logic into the timer hook would bury business logic in a Gateway hook |
| Additive `readOnly` param + guards on the already-forked lot editor (Principle VI extension) | Review mode must disable every editor mutation affordance on the only editor copy this app uses, without touching vendor code | `pointer-events` wrapper is unverified, blocks legitimate table review, and does not guard message handlers; hiding controls contradicts spec Q4; editing vendor `kanoaAPP` is prohibited |
| STRT deviation: pending marker kept (not deleted) on publish exception, unlike COMP | The pending marker is STRT's durable "start initiated" record and retry-scan key; deleting it orphans started orders | COMP-identical deletion + status-only scan would retroactively STRT legacy Closed orders and miss publish-exception starts (research R3) |
