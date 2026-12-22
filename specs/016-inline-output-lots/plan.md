# Implementation Plan: Inline Output Lots on Receive Material

**Branch**: `016-inline-output-lots` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/016-inline-output-lots/spec.md`

## Summary

Move the Output Lots section out of the embedded `components/lotOperationEditor` and onto the Receive Material page itself (`training/receiveMaterial`, `kanoaCustomCore`), together with everything it needs to work: the table/action bindings, the permission derivation, the `sendOutputLotEvent` save handler and the `saveLotOperation()` method — with only mechanical namespace adaptations (editor params → page order state). Then delete `components/lotOperationEditor`. The lot editor popup (`components/outputLotEventEditor`), the order/material/quantity cards, the tank selector and the Confirm flow are unchanged. This is approach **A1** from the research in the preceding conversation: a behaviour-preserving relocation of already-verified code (specs 005/007/008/010/013/015), not a redesign. Decisions R1–R10 are in [research.md](./research.md); the state model is in [data-model.md](./data-model.md); the interface contract is in [contracts/view-interfaces.md](./contracts/view-interfaces.md); validation is in [quickstart.md](./quickstart.md).

## Technical Context

**Language/Version**: Perspective view JSON (Ignition 8.3.10) with inline Jython 2.7 binding transforms/event scripts (tabs); no Python module code changes

**Primary Dependencies**: KanoaMES 1.15.11 `system.kanoa.lot` (`getLotEvents`, `getLotsForLotOperationEvent`, `getLotOperations`, `executeLotOperation`, `updateLotEvent`, `deleteLotEvent`, `addLot`), `system.kanoa.serial`, `system.kanoa.security`, `system.kanoa.utilities`, `system.kanoa.toast`; existing `custom.ops.receiving` (`getReceivingOrder`, `getReceivedQtyForOrder`) unchanged

**Storage**: KanoaMES SQL Server tables via `system.kanoa.*` only — no schema change, no new storage

**Testing**: `python3 -m json.tool` + structural assertions (quickstart Step 1), then manual Gateway scenarios V1–V13 on disposable orders against the local stack (no automated Perspective harness exists); evidence in `evidence/` per Constitution Principle V

**Target Platform**: Perspective session, project `kanoaCustomCore` (inherits `kanoaAPP`; runnable via `kanoaCustom`), local Docker/Podman Compose stack

**Project Type**: Ignition Perspective configuration change (2 view files touched, 1 view deleted)

**Performance Goals**: Page loads with no noticeable delay; inlining removes one embedded view's worth of binding evaluation (input-lots binding, asset-link lookups, debug startup script) and the duplicate read-only derivation — net fewer queries per page load than today

**Constraints**:
- `kanoaAPP` and `KANOA_SCRIPTS` are not touched (Principle II); all changes live in `kanoaCustomCore`, nothing is duplicated into the runnable `kanoaCustom` project.
- Exactly one live `sendOutputLotEvent` handler may exist after the change (page-scope double-processing hazard, research R6).
- Operator-visible behaviour is identical to today; any delta found in verification is a defect in the move, not a design improvement.
- Tab indentation in all transplanted Jython; Designer export (including `resource.json`) committed (Principles I, III).

**Scale/Scope**: 1 page view modified (`training/receiveMaterial`), 1 popup view comment-only at most (`components/outputLotEventEditor`), 1 view deleted (`components/lotOperationEditor`); ~10 binding/script transplants with mechanical adaptations; single operator per screen

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Principle | Status | Evidence |
|---|-----------|--------|----------|
| I | Version-controlled Gateway state | ✅ Pass | All edits are to exported `view.json`/`resource.json` files under `kanoaCustomCore`; the deleted view's files are removed in git. Designer re-export regenerates `resource.json` signatures (research R9); no Designer-only state. |
| II | Project boundaries | ✅ Pass | Only `kanoaCustomCore` is touched. `kanoaAPP` (vendor, "Do not edit") and `KANOA_SCRIPTS` unchanged — enforced by quickstart Step 1c scope guard. Nothing duplicated into `kanoaCustom`; it inherits the change. |
| III | Jython 2.7 / Ignition API | ✅ Pass | Transplanted scripts are the existing Jython 2.7 inline scripts verbatim except mechanical adaptations; tabs preserved; only `system.*`/`system.kanoa.*` calls, all already in use. |
| IV | API-first, idempotent operations | ✅ Pass | Writes remain `executeLotOperation` / `updateLotEvent` / `deleteLotEvent` / `addLot` + serial allocation, unchanged. Existing idempotency guards retained: popup `saving` flag, save-failure keeps editor open, earlier lots updated in place by stable `lotEventId` lookup, no-duplicate event filtering in order mode. No direct SQL. |
| V | Verifiable, observable changes | ✅ Pass | Verification path is normative in spec.md Testing section and executable in quickstart.md (static assertions + V1–V13 Gateway scenarios + prior-spec regressions), with evidence files required before merge. Existing toasts/`system.perspective.print` diagnostics retained. |
| VI | Kanoa-first, no custom components or methods | ✅ Pass (see evaluation below) | No new Perspective view, embeddable view, script module or method is created: existing approved code is *relocated* into the already-customised Receive Material view and the source copy deleted. Native assets were evaluated (below). |

### Kanoa-first evaluation and approval record (Principle VI)

**Requirement**: Receive Material must own its Output Lots section and lot create/update/delete behaviour directly, and the embedded lot operation editor must be removed (spec FR-001…FR-011).

**Native assets evaluated**:

| Native asset | Why it is not sufficient / not used as-is |
|--------------|--------------------------------------------|
| `kanoaAPP` `kanoa/mes/lots/lotOperationEditor` (vendor) | Cannot be edited (Principle II) and cannot lock an operation, default receiving values, or keep the popup open on failure — established in spec 005's evaluation. Its Output Lots *pattern* is what the approved project copy already implements. |
| `kanoaAPP` `kanoa/mes/lots/outputLotEventEditor` (vendor) | Already superseded by the approved project copy (spec 005); reused unchanged as the popup (research R7). |
| `kanoaCustomCore` `components/lotOperationEditor` (approved copy, spec 005, extended by 007/010/013) | Works, but is embedded whole while only Output Lots is used; this feature *moves* its Output Lots portion into the page and deletes the copy — it does not create a new fork. |
| `custom.ops.receiving.receiveOrder()` (existing custom module method) | Implements a different single-lot create-then-transfer flow with its own validation; substituting it for the popup handshake would change behaviour and is out of scope (research R5 alternative rejected). |
| `system.kanoa.lot.*` APIs | Used as they are today for every read/write; no new data-access code. |

**Proposal**:
- Transplant the `flxOutputLots` subtree, its five dependent bindings, the `sendOutputLotEvent` handler and the `saveLotOperation()` method from the approved editor copy into the already-approved Receive Material view, with the mechanical adaptations in research R2–R5/R8.
- Delete `components/lotOperationEditor` after Gateway verification, in the same change (research R6).
- Optional comment-only updates in `components/outputLotEventEditor` where comments name the old caller (research R7); no behaviour change.

**Maintenance cost**: On KanoaMES upgrade, diff Receive Material + `components/outputLotEventEditor` against vendor `lotOperationEditor`/`outputLotEventEditor` (previously: editor copy + popup). The transplanted logic is vendor-derived and already carried since spec 005; total fork surface does not grow — the input-lots/header/footer parts of the fork are deleted with the editor view.

**Approval**: ☑ Approved by the project owner on 2026-12-22 in the planning conversation: approach comparison presented (A1 inline move vs. A2 rewrite vs. B new embeddable vs. C keep embedded), user chose A1 verbatim move with `components/lotOperationEditor` removal, and directed that the work proceed via Spec Kit (`specs/016-inline-output-lots`). Extending beyond this relocation (new behaviour, new component/method) requires renewed approval.

**Post-design re-check (after Phase 1)**: ✅ Pass, unchanged. Research/data-model/contracts introduced no new component, method, dependency or storage: the design relocates existing bindings/scripts within the already-approved Receive Material view and deletes the source view. No Principle I–VI gate changes status; the single-handler invariant (research R6) and the static scope guard (quickstart Step 1c) keep Principles II/IV/V enforceable during implementation.

## Project Structure

### Documentation (this feature)

```text
specs/016-inline-output-lots/
├── plan.md                    # This file
├── research.md                # Phase 0 decisions R1–R10
├── data-model.md              # View-state entities, transitions, validation
├── quickstart.md              # Static checks + V1–V13 validation scenarios
├── contracts/
│   └── view-interfaces.md     # Page/popup/message contract after the move
├── checklists/
│   └── requirements.md        # Spec quality checklist (from /speckit-specify)
└── evidence/                  # Created during implementation verification
    ├── us1-create-lot.md
    ├── us2-maintain-lots.md
    └── us3-review-confirm.md
```

### Source Code (repository root)

```text
services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/
├── training/
│   └── receiveMaterial/
│       ├── view.json          # flxOutputLots inlined; bindings + root scripts ported (R1–R5, R8)
│       └── resource.json      # Regenerated by Designer export
├── components/
│   ├── outputLotEventEditor/
│   │   └── view.json          # UNCHANGED behaviour; comment-only caller-name updates at most (R7)
│   └── lotOperationEditor/    # DELETED after verification (view.json, resource.json, thumbnail.png) (R6)
└── (no other project touched: kanoaAPP, KANOA_SCRIPTS, kanoaCustom all unchanged)
```

**Structure Decision**: Keep the feature inside the one already-owned page view, mirroring specs 005–015's pattern of editing the exported Receive Material/editor views in `kanoaCustomCore`. No new view, embeddable view, or script module is created; the lot operation editor view is removed because Receive Material was its only consumer (verified by project search).

## Implementation Outline (per file)

1. **`training/receiveMaterial/view.json` — inline the subtree (R1, R3)**
   1. Replace root children/3 `EmbeddedView` (`components/lotOperationEditor` embed + its param bindings) with the `flxOutputLots` subtree copied from the editor, `domId`s unchanged, position `basis: 200px`.
2. **`training/receiveMaterial/view.json` — page state and bindings (R2, R3, R4, R8)**
   1. Add custom properties: `lotOperationEvent` (all-null holder), `lotOperationEventInfo` (all-null row keys), `display`, `lotOperations` (editor snapshot), `outputLotEvents` (`data: []` + selection), `security` (`{config: {}, userCRUD: null, userId: null}`).
   2. Add view bindings ported from the editor: `custom.outputLotEvents.data` (re-sourced per R2), `custom.outputLotEvents.userAction` (unchanged), `custom.security` (unchanged), `custom.lotOperationEventInfo` (path → `view.custom.lotOperationEvent`, operation constant `'Receive'`), `custom.display` (no `lotOperationName` struct key; lock hardcoded) + `custom.lotOperations` (unchanged).
   3. Do **not** add a `custom.readOnly` binding — the page's existing startup-set `custom.readOnly` is the single source (R4).
3. **`training/receiveMaterial/view.json` — button/table adaptations (R4, R5)**
   1. **+ button**: popup params now built from `view.custom.order` + constants (`serialName 'RCV'`, `hideOperationHeader true`); tooltip binding simplified to the constant text; enabled binding simplified to `not readOnly and userAction.canCreate` (no header-asset condition, as in the receive flow today).
   2. **Edit button**: popup `hideOperationHeader` param becomes constant `true`; row-own-event logic unchanged.
   3. **Delete / clear-selection buttons and the table**: unchanged (they already reference `view.custom.outputLotEvents.*`, `view.custom.security`, `view.custom.readOnly` by the same names).
4. **`training/receiveMaterial/view.json` — root scripts (R5)**
   1. Add root custom method `saveLotOperation()` ported from the editor with adaptations: `inputLotEvents = []`, order-mode check via `custom.order.workOrderId`, input-refresh lines removed, event-id write-back via dict-copy assign to `custom.lotOperationEvent`.
   2. Append root message handler `sendOutputLotEvent` (pageScope) ported verbatim except `workOrderId` resolution from `custom.order` (injection + earlier-lot branch condition).
   3. Do not port `opAssetSelected` / `sendInputLotEvent`. Existing handlers (`lotUpdate`, `confirmReceiveOrder`, tank/truck selection) and the startup script are unchanged.
5. **`training/receiveMaterial/resource.json`** — regenerated by Designer export after the edits (R9); JSON validated with `python3 -m json.tool` throughout.
6. **`components/outputLotEventEditor/view.json`** — optional comment-only updates naming the caller as Receive Material (R7); revert this touch if it produces unrelated export churn.
7. **Delete `components/lotOperationEditor/`** (view.json, resource.json, thumbnail.png) after quickstart V1–V13 pass on the Gateway, in the same commit set (R6). Git history is the rollback.
8. **Verification** — quickstart Step 1 static assertions (incl. single-handler count and scope guard), then V1–V13 with evidence files; record results before requesting review.

## Risks

| Risk | Mitigation | Check |
|------|------------|-------|
| Two live `sendOutputLotEvent` handlers double-process one save (duplicate lots) | Embedding removed atomically with handler addition (R6); static assertion counts exactly one handler definition; editor directory deleted in-feature | Quickstart 1b, V2, V3 |
| Event-id write-back does not re-trigger `lotOperationEventInfo` on the page (later lots create new events / lose grouping) | Dict-copy assign to `custom.lotOperationEvent` (R3) + explicit `refreshBinding` already in the ported method | V2, V6 (grouping), V4 |
| Stale Designer-session snapshots (user CRUD, TRUCK01 asset) copied as defaults | Null-safe default shapes (R8); bindings overwrite on load | V1, V9 |
| Table height/clipping changes vs. the embedded view at constrained widths | `basis: 200px` replicates embedded sizing; cards/tank/Confirm positions unchanged | V1 + spec 015 width/theme spot-check |
| Receive operation unconfigured now fails differently | `display`/`lotOperations` rule ported (R2), not hardcoded-visible | V1 (and 005 V9 regression) |
| Upgrade drift: page now carries the forked Output Lots logic | Documented maintenance cost (Constitution Check); input/header/footer fork parts deleted with the editor, net fork shrinks | Upgrade note in PR description |

## Complexity Tracking

| Violation / deviation | Why needed | Simpler alternative rejected because |
|-----------------------|------------|-------------------------------------|
| Receive Material page now contains forked vendor-derived lot-editor logic inline (inherited from the spec 005 approved copies; Principle VI deviation carried over, not new) | The user requires Output Lots and its create/update/delete behaviour to live on the page and the embedded editor view to be removed; the editor had exactly one consumer, so this is a relocation of the approved copy, not a second fork | (a) Keeping the embedded editor (status quo) — rejected by the user: page does not own the section and carries dead embedded machinery. (b) New dedicated `components/outputLots` embeddable — rejected: still embedded, new component needs its own approval, single consumer makes reuse speculative (spec 015 precedent favours inline for single-page features). (c) Receiving-only rewrite on `custom.ops.receiving` — rejected: behaviour-change risk against five verified specs for zero operator benefit (research R1/R5). |
