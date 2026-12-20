# Implementation Plan: Receive Material Order Cards (Proof of Concept)

**Branch**: `014-receive-material-order-cards` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/014-receive-material-order-cards/spec.md`

## Summary

Create five standalone Perspective testing views (`testing/receiveMaterialCards/variant1`…`variant5` in `kanoaCustomCore`) that each show the Receive Material page shell (title + inert Back) with the order presented as two read-only Kanoa-style cards — identity (order number, title, material, due date, colored status) and quantities (target, actual already-received, remaining) — using one identical mock order in every variant. The five variants differ only in layout so a reviewer can pick a winner; the production `training/receiveMaterial` page is not modified in any way. Design decisions and evidence are in [research.md](research.md) (R1–R8); the field/layout contract is in [contracts/variant-views.md](contracts/variant-views.md); canonical mock values are in [data-model.md](data-model.md); validation steps are in [quickstart.md](quickstart.md).

## Technical Context

**Language/Version**: Perspective view JSON (`view.json`/`resource.json`) for Ignition 8.3.10; inline binding script transforms in Jython 2.7 (session scope) for display formatting only — no script modules are added or changed.

**Primary Dependencies**: Native KanoaAPP assets referenced read-only — style classes `kanoa/container`, `kanoa/font/*`, `kanoa/button/outlined`, theme tokens (`--kcSurface`, `--kcOutline`, `--kcOnSurface`) following the native `kanoa/mes/templates/display/flxContentCard` anatomy; `system.kanoa.utilities.formatNumber` and `system.kanoa.utilities.getContrastingColor` in binding transforms (the same APIs the production page/schedule already use). No new dependencies; pinned versions unchanged.

**Storage**: None. Mock order lives in each view's `custom.mockOrder`; no database, no Gateway files, no live order reads or writes.

**Testing**: `python3 -m json.tool` parse checks plus a documented inline structural check (quickstart Step 1), and a manual Gateway/Designer pass for rendering, themes, widths and edge-case substitutions (quickstart Steps 2–5), per constitution Principle V. No automated Perspective UI harness exists in this repo.

**Target Platform**: Linux Docker Compose local stack (Ignition 8.3.10, KanoaMES 1.15.11) — Perspective client screens under the `kanoaCustomCore` project (runnable via `kanoaCustom`).

**Project Type**: Perspective views (proof of concept)

**Performance Goals**: N/A — five static display views with mock data; no loads, queries or writes.

**Constraints**: Production `training/receiveMaterial` and schedule untouched (byte-identical files); no `kanoaAPP` edits; inherited resources not duplicated; all card fields read-only; Back inert; no writes of any kind (no MES, lot, status or ERP/MQTT effects); branch-only proof of concept — production adoption requires a separate feature.

**Scale/Scope**: 5 new view folders × (`view.json` + `resource.json`); 8 displayed values per variant; 0 new script modules, style classes, or components intended for reuse.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design below.*

**Pre-design check**

- **I. Version-Controlled Gateway State — PASS.** All artifacts are repository files (five view/resource JSON files under the mounted `kanoaCustomCore` project); a clean checkout recreates them; no image/module pins change; no generated state is committed (Designer thumbnails, if generated, are committed only as part of a real Designer export — quickstart Step 5).
- **II. Respect Ignition Project Boundaries — PASS.** New views live in `kanoaCustomCore` (its `views/testing` area) per the request; `kanoaAPP` resources are referenced (style classes/tokens), never edited or duplicated; no WebDev resources are involved.
- **III. Jython 2.7 / Ignition API Compatibility — PASS.** The only code is inline session-scope binding transforms, written Jython 2.7-compatible (tab indentation, `unicode()`/`basestring`) following the production page's existing transforms; only documented `system.kanoa.*` utilities are called.
- **IV. API-First, Idempotent Data Operations — PASS (vacuously, by design).** The variants perform no data operations at all: no reads from MES, no writes, nothing to make idempotent. This is stronger than the principle requires and is the point of a mock-data proof of concept.
- **V. Verifiable, Observable Changes — PASS.** [quickstart.md](quickstart.md) gives exact commands (JSON parse, structural check, untouched-production check) and exact manual Gateway steps with expected results mapped to SC-001…SC-008. No mutations exist, so rerun-idempotency evidence does not apply (stated in quickstart/research R8).
- **VI. Kanoa-First (no custom components/methods) — PASS as a recorded proof-of-concept exception.** The five views are new components by the constitution's definition, so the gate applies. The native assets were evaluated first (research R2/R3): native style classes, tokens, the `flxContentCard` anatomy and the schedule's status-chip pattern are reused rather than reinvented, and no new script methods are created (inline transforms are configuration). What native capability cannot do is *show five alternative layouts of a redesigned header for comparison* — that is the explicitly requested purpose of this branch, recorded here and in the spec (FR-019) as the approval for these throwaway testing views only. Production adoption of any variant remains subject to a separate Principle VI approval in its own feature; nothing in this plan approves it. Maintenance cost is bounded by the branch-only, disposable nature of the views.

**Post-design re-check (after Phase 1)**: PASS, unchanged. The design adds no new dependencies, modules, style classes or data flows beyond the pre-design assessment; research R1–R8, the data model, contracts and quickstart are consistent with every principle above. The single justified deviation (five throwaway views under Principle VI) is recorded in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/014-receive-material-order-cards/
├── plan.md              # This file
├── research.md          # Phase 0 output: decisions R1–R8
├── data-model.md        # Mock order entity, canonical values, substitutions
├── quickstart.md        # Validation guide mapped to SC-001…SC-008
├── contracts/
│   └── variant-views.md # Per-variant layout, field, interaction and equivalence contracts
├── checklists/
│   └── requirements.md  # Spec quality checklist (from /speckit-specify)
└── spec.md              # Feature specification
```

### Source Code (repository root)

```text
services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/
├── variant1/view.json + resource.json   # Stacked rows (label-left/value-right)
├── variant2/view.json + resource.json   # Side-by-side cards (label-above-value)
├── variant3/view.json + resource.json   # Hero header + quantity metrics
├── variant4/view.json + resource.json   # Tiles, status chip top-right
└── variant5/view.json + resource.json   # Compact grid
```

Reference only (not modified): `training/receiveMaterial` (current page: title/Back styling, binding transform patterns, resource.json shape), `training/receivingOrdersSchedule` (status chip pattern), `kanoaAPP` views `kanoa/mes/templates/display/flxContentCard` and `kanoa/mes/workOrders/woEditor` (native card/header anatomy), `kanoaAPP` style classes `kanoa/container`, `kanoa/font/*`, `kanoa/button/outlined`.

**Structure Decision**: Five sibling folders under a new `receiveMaterialCards` folder inside the existing `views/testing` area of `kanoaCustomCore` (research R1). Each variant is a self-contained view (`view.json` + `resource.json`) carrying the identical `custom.mockOrder`; no shared embeddable view is created, keeping each design independently openable and comparable, and keeping the throwaway scope to plain view files.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Five near-duplicate new views (Principle VI “component per new view”), instead of one parameterized view | The deliverable is a visual comparison of five different card layouts on identical data; a single view with a layout switch cannot itself display five layouts side by side for review (spec FR-003, research R1) | One view + layout parameter: would need custom switching logic, cannot be eyeballed as five alternatives, and obscures exactly what the reviewer must judge. The five views are disposable proof-of-concept artifacts on a feature branch; production adoption is a separate, gated feature |

No other constitution violations. In particular: no new script modules/methods, no new style classes, no vendor-project edits, no data writes.
