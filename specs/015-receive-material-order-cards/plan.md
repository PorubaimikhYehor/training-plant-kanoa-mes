# Implementation Plan: Receive Material Order Cards on the Production Page

**Branch**: `015-receive-material-order-cards` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/015-receive-material-order-cards/spec.md`

## Summary

Port the approved variant 6 design (branch `POC`) into the production Receive Material page: replace the five flat header rows and the editable Actual Qty field with the Order card (bold order number, title, due date + system-coloured status on the bottom line), the Material card (bold material name, material description) side by side with it, and three separate quantity cards (Target from the order, Actual as the sum of the order's lot quantities via the existing `getReceivedQtyForOrder`, Remaining as `max(Target − Actual, 0)`). Cards sit above the embedded lot operation editor (Output Lots area). Quantities recalculate on the editor's existing `lotUpdate` page message. The only backend change is two additive read-only fields (`statusColor`, `materialDescription`) in the existing `_orderSummary()` projection. Design decisions R1–R7 are in [research.md](research.md); the field/layout contract is in [contracts/view-interfaces.md](contracts/view-interfaces.md); validation is in [quickstart.md](quickstart.md).

## Technical Context

**Language/Version**: Ignition 8.3.10; Perspective view JSON for `training/receiveMaterial`; Jython 2.7.4 inline binding transforms and page-message handler scripts (session scope) in the view; Jython 2.7 Gateway module `custom.ops.receiving` for the `_orderSummary` extension. No Python 3-only constructs in Gateway/view code.

**Primary Dependencies**: Native KanoaMES 1.15.11 APIs already used by the page — `system.kanoa.order.getProductionOrders` (canonical row via `_getOrder`), `system.kanoa.lot.getLotEvents` (via existing `getReceivedQtyForOrder`), `system.kanoa.utilities.formatNumber` / `getContrastingColor`; native Kanoa style classes (`kanoa/container`, `kanoa/font/*`, `--kcSurface`/`--kcOutline` tokens) and the lot editor's floating `lblTitle` pattern. Design source: variant 6 on branch `POC` (read-only reference, not modified as part of this feature's runtime).

**Storage**: None new. No tables, no writes added. Card values are projections of the canonical order row and of persisted lot events; Remaining is derived in bindings, never stored.

**Testing**: No automated Perspective/Gateway harness for view rendering (spec 011/013/014 precedent). Verification = JSON-parse + structural assertions (quickstart Step 1), Jython 2.7 compile of the edited module in the Gateway container, and manual Gateway scenarios V1–V8 against disposable orders (card correctness, lot create/update/remove recalculation, boundary/review cases, Confirm + COMP regression, themes/widths), with evidence under `specs/015-receive-material-order-cards/evidence/`. Gateway restarts require asking the user first (repo convention).

**Target Platform**: Linux Docker Compose local stack (Ignition 8.3.10, SQL Server 2022, Mosquitto); runnable Perspective project `kanoaCustom` inheriting `kanoaCustomCore`, serving `training/receiveMaterial`.

**Project Type**: Perspective client customization in `kanoaCustomCore` only: one exported view (+ sibling `resource.json`) and one existing Gateway script module extension — the same surface shape as specs 005–013.

**Performance Goals**: Recalculation is one indexed-by-order lot-event sum per lot change (same cost as the existing startup load); no polling or timers. Card rendering adds no measurable page-load work beyond the existing received-quantity query.

**Constraints**: Fail-closed quantities — an unloadable received total renders "Unavailable" with a visible error, never a stale total (FR-011). Existing protections unchanged: canonical load and access modes (spec 013), Confirm gating and idempotent close (spec 008), ERP COMP exactly-once (specs 011/013). `kanoaAPP`/`KANOA_SCRIPTS` untouched; no direct SQL; Gateway-churn files not committed; view edits update the sibling `resource.json` signature.

**Scale/Scope**: One production page, two cards + three quantity cards, two additive summary fields, one extended message handler. Out of scope: lot editor internals, schedule page changes, new quantity entry paths, POC branch changes.

**Resolved in Phase 0** (see [research.md](research.md)): R1 transplant variant 6 into the header position above the embedded editor; R2 remap bindings to `custom.order.*` reusing production transforms; R3 status colour + material description via extended `_orderSummary`; R4 Actual from `getReceivedQtyForOrder` recalculated on `lotUpdate`; R5 retire editable Actual Qty/`actualQtyKg` (verified unconsumed); R6 quantity bindings with "Unavailable" on missing inputs; R7 Principle VI scope. No `NEEDS CLARIFICATION` items remain.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design below.*

**Pre-design check**

- **I. Version-Controlled Gateway State — PASS.** All changes are to exported, version-controlled files (`receiveMaterial/view.json` + `resource.json`, `custom/ops/receiving/code.py`); no pins change; verification evidence in `quickstart.md`/`evidence/`.
- **II. Respect Ignition Project Boundaries — PASS.** Edits stay in `kanoaCustomCore` (its `training/receiveMaterial` view copy and its custom receiving module); `kanoaAPP` and reusable `KANOA_SCRIPTS` hooks untouched; inherited resources not duplicated — the POC variant 6 view is a design reference ported by configuration, not copied as a production resource.
- **III. Jython 2.7 / Ignition API Compatibility — PASS.** Only documented `system.kanoa.*` utilities already used by the page are called; view scripts follow existing tab-indented conventions; compile-checked under the container's Jython 2.7.
- **IV. API-First, Idempotent Data Operations — PASS.** No data operations are added; the two new summary fields are read-only projections of the canonical Kanoa order row (`getProductionOrders` via the existing `_getOrder`), the received total reuses the existing API-based `getReceivedQtyForOrder`, and Confirm's locked, reload-verified, idempotent close is untouched.
- **V. Verifiable, Observable Changes — PASS.** Quickstart gives exact static commands and manual scenarios V1–V8 mapped to SC-001…SC-005; recalculation failures surface a visible error and log through the receiving module logger; no secrets in logs/evidence.
- **VI. Kanoa-First (no custom components/methods) — PASS with the recorded approval below.** Native Kanoa data and patterns cover every value (canonical order row, schedule status colour, existing received-total API, editor `lblTitle` pattern, existing page `lotUpdate` signal). No new module, method, component, or style class is created; the change extends an already-approved custom module's read projection and reconfigures an already-customized view. This feature is the separate production-adoption feature that spec 014 FR-019 required, with variant 6 selected by the requester on the `POC` branch.

**Post-design re-check (after Phase 1)**: PASS, unchanged. The design adds no dependencies, storage, or write paths beyond the pre-design assessment; research R1–R7, the data model, contracts, and quickstart are consistent with every principle above.

### Principle VI Approval Record

**Request**: Approve (a) two additive read-only fields (`statusColor`, `materialDescription`) in `_orderSummary()` of the already-approved `custom.ops.receiving` module, sourced from the canonical order row it already loads; (b) reconfiguration of the already-customized `training/receiveMaterial` view (variant 6 cards, removal of duplicated header fields and the editable Actual Qty field, `lotUpdate` handler extension to reload the existing received total). No new custom method, component, or style class.

**Rationale**: Native capability cannot present the approved variant 6 header on the production page by configuration alone — the summary projection drops exactly the two fields the Material/status cards need, and the quantity total must refresh on lot changes. Extending the existing canonical projection is the smallest change that keeps one source of truth (the loaded order) for every card value.

## Project Structure

### Documentation (this feature)

```text
specs/015-receive-material-order-cards/
├── plan.md              # This file
├── research.md          # Phase 0 output: decisions R1–R7
├── data-model.md        # Extended order summary + derived quantities
├── quickstart.md        # Validation guide mapped to SC-001…SC-005 (V1–V8)
├── contracts/
│   └── view-interfaces.md  # Page structure, card, summary, recalculation contracts
├── checklists/
│   └── requirements.md  # Spec quality checklist (from /speckit-specify)
└── spec.md
```

### Source Code (repository root)

```text
services/ignition/projects/kanoaCustomCore/
├── com.inductiveautomation.perspective/views/training/receiveMaterial/
│   ├── view.json        # Variant 6 cards replace header rows; Actual Qty field removed;
│   │                    #   lotUpdate handler reloads receivedQtyKg
│   └── resource.json    # signature/timestamp updated for the edited view
└── ignition/script-python/custom/ops/receiving/code.py
                         # _orderSummary: + statusColor, + materialDescription (additive)
```

Reference only (not modified): variant 6 view on branch `POC` (design source), `components/lotOperationEditor` (floating-title pattern + `lotUpdate` sender), `training/receivingOrdersSchedule` (status-chip presentation to match).

**Structure Decision**: Keep the feature inside the two already-owned surfaces — the exported Receive Material view and the `custom.ops.receiving` module — mirroring specs 005–013. No shared embeddable card view is created: the cards are part of this one page, bound to its canonical `custom.order`, exactly as the flat rows they replace were.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | — | — |
