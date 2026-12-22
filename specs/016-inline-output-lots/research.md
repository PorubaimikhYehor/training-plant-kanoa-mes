# Research: Inline Output Lots on Receive Material

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-22

Each decision below comes from reading the three current views as exported in `kanoaCustomCore` (the runnable `kanoaCustom` project has no copy of these views and inherits `kanoaCustomCore`):

- `training/receiveMaterial/view.json` — embeds `components/lotOperationEditor` at `root.children/3` (`EmbeddedView`, `position.basis = 200px`), passing `lotOperationName="Receive"`, `serialName="RCV"`, `hideOperationHeader=true` plus bindings for `workOrderId`, `orderNumber`, `itemId`, `itemUnitId`, `readOnly` from `view.custom.order.*` / `view.custom.readOnly`.
- `components/lotOperationEditor/view.json` — root children: `flxOperation` (header), `flxInputLots`, `flxOutputLots` (the element to move), `flxActions` (footer, `position.display=false`), `lblDebug` (`display=false`). Root scripts: custom method `saveLotOperation()` and page-scope handlers `opAssetSelected`, `sendOutputLotEvent`, `sendInputLotEvent`.
- `components/outputLotEventEditor/view.json` — standalone popup; Save sends page message `sendOutputLotEvent`, handler `outputLotEventSaved` closes it on success. Already carries the receiving defaults (RCV preview, order link, item/unit defaults, last-lot location) in its `custom.lotEventInfo` binding.

Search evidence: `components/lotOperationEditor` is referenced as an embedded view path **only** by `training/receiveMaterial` in `kanoaCustomCore`; no other page, popup or script consumes it. The vendor originals live in `kanoaAPP` under `kanoa/mes/lots/` and are not touched (Principle II).

## Decisions

### R1. Move, don't copy-and-keep: transplant `flxOutputLots` verbatim into Receive Material

- **Decision**: Copy the `flxOutputLots` container subtree (title label, four action buttons, table) from the lot operation editor into `training/receiveMaterial` at the current `EmbeddedView` position (root children/3, between the quantity cards and the Destination Tank selector), keeping its `domId`s (`flxOutputLots`, `btnAddLotEvent-1`, `table-1`, … — verified unique in the Receive Material view). Set its position to `basis: 200px`, replicating the sizing the embedded view had; the container's own `minHeight: 200px` style is kept.
- **Rationale**: The subtree is self-contained except for `view.*` references (R3). A1 was chosen by the user after comparing approaches (see plan Complexity Tracking): LOE has a single consumer, so after the move the embedded editor is deleted and exactly one copy of the behaviour remains — on the page that uses it, consistent with spec 015's precedent of keeping single-page features inside the page instead of creating a shared embeddable view.
- **Alternatives considered**: (a) Extract a new `components/outputLots` embeddable view and embed that instead — rejected for this feature: still an embedded view, and a new component needing its own Principle VI approval, for a section with exactly one consumer. (b) Keep embedding the lot operation editor and only tidy visibility — rejected: the user explicitly wants Output Lots owned by the page and the editor removed. (c) Rewrite a receiving-only version from scratch — rejected: reimplementation risk against five verified behaviours (specs 005/007/008/010/013/015) for no operator benefit.

### R2. Port the view-level bindings, adapted to Receive Material state

- **Decision**: Add to the Receive Material view the bindings the subtree depends on, keeping the same `custom.*` names so transplanted button/table scripts work unchanged:
  - `custom.outputLotEvents.data` — order-mode merge/sort binding (spec 007), re-sourced: `lotOperationEventId` from the new page state (R3), `workOrderId` from `view.custom.order.workOrderId`, operation name constant `'Receive'`.
  - `custom.outputLotEvents.userAction` and `custom.security` — ported unchanged (permission derivation from the session user).
  - `custom.lotOperationEventInfo` — ported, re-sourced to the new page state (R3), Receive operation id injected in the transform exactly as today (spec 005 R1).
  - `custom.display` + `custom.lotOperations` — ported to keep the "Output Lots shown only when the Receive operation resolves and allows output lots" rule, with the lock hardcoded (this page always runs Receive) instead of a `lotOperationName` param.
- **Rationale**: These five bindings are the entire data/permission layer of the subtree. Keeping names identical minimises script edits to the two button scripts that build popup params (R4).
- **Alternatives considered**: Hardcoding visibility (always show Output Lots) and dropping `lotOperations`/`display` — rejected: it would silently change the unconfigured-operation edge case (spec 005 FR-003) that the current rule handles.

### R3. Page state replacing `params`: `custom.order` + a `custom.lotOperationEvent` holder

- **Decision**: Introduce one new Receive Material custom property, `custom.lotOperationEvent` = `{lotId: null, lotOperationEventId: null, lotOperationId: null}` — the same shape the embedded editor received as `params.value`. Remapping used by all ported scripts/bindings:

  | Lot operation editor reference | Receive Material replacement |
  |---|---|
  | `view.params.workOrderId` | `(view.custom.order or {}).workOrderId` |
  | `view.params.orderNumber` | `view.custom.order.orderNumber` |
  | `view.params.itemId` / `itemUnitId` | `view.custom.order.itemId` / `itemUnitId` |
  | `view.params.serialName` | constant `'RCV'` |
  | `view.params.lotOperationName` | constant `'Receive'` |
  | `view.params.hideOperationHeader` | constant `True` (popup param only) |
  | `view.params.value` | `view.custom.lotOperationEvent` |
  | `view.params.readOnly` | **dropped — dead parameter** (see R4) |

- **Rationale**: `custom.order` is already the canonical, startup-loaded order summary (`custom.ops.receiving.getReceivingOrder`), carrying `workOrderId`, `orderNumber`, `itemId`, `itemUnitId` (specs 010/015). A holder object for the operation-event ids is needed because `saveLotOperation()` writes the created event id back and the `lotOperationEventInfo` binding must re-run on that write — in the editor this happened via `params.value`; on the page the write-back assigns a dict copy to `custom.lotOperationEvent` (the same copy-assign pattern the editor's `assetInfo` onChange already uses), which re-triggers the binding on `view.custom.lotOperationEvent`.
- **Alternatives considered**: Passing ids through new top-level page params — rejected: Receive Material is a navigated page; its params are the schedule's entry contract (`order`, `workOrderId`, …) and must not grow lot-editor state. Storing the event id as a flat `custom` scalar — rejected: the info binding and both button scripts consume the holder shape from the editor; keeping the shape avoids rewriting them.

### R4. Read-only comes solely from Receive Material's existing `custom.readOnly`

- **Decision**: Do **not** port the lot operation editor's `custom.readOnly` binding. The transplanted buttons/scripts already guard on `view.custom.readOnly`, which now resolves to Receive Material's own `custom.readOnly`, set at startup from the canonical `getReceivingOrder` access mode (spec 013: `review` ⇒ read-only). The embedded view's `props.params.readOnly` binding from Receive Material is removed with the embedded view; it was dead (the editor never reads `params.readOnly` — verified: 0 occurrences; its `custom.readOnly` binding derives from `workOrderId` instead, duplicating the same canonical check a second time).
- **Rationale**: One canonical access-mode decision per page load (spec 013), no second `getReceivingOrder` call per page, and the button guards need no edits (same property name).
- **Alternatives considered**: Porting the editor's binding for "verbatim" purity — rejected: it would compete with the page's startup assignment and re-introduce the duplicated canonical check the move should remove.

### R5. Move the persistence scripts to the page root; drop input-lot wiring

- **Decision**: Move `sendOutputLotEvent` (page-scope handler) and `saveLotOperation()` (root custom method) onto the Receive Material root scripts, with only these adaptations:
  - `workOrderId` resolution from `view.custom.order` (R3), in both the handler's order-link injection and its earlier-lot branch condition, and in `saveLotOperation()`'s order-mode filter.
  - `inputLotEvents` passed to `executeLotOperation` becomes `[]` (Receive has no input lots; the editor's input table is not moved), and the two `refreshBinding("custom.inputLotEvents.data")` calls are removed.
  - Event-id write-back targets `custom.lotOperationEvent` via dict-copy assign (R3); the failure branch still must not overwrite it (spec 013-era hardening preserved).
  - Everything else — serial consumption (`getNextSerialNumber` + `addLot`), earlier-lot in-place `updateLotEvent` branch with item/unit immutability, current-event filtering, header-asset mirroring from the first saved lot, toasts, `refreshBinding` calls, `lotUpdate` send, and the `outputLotEventSaved {ok, message}` reply — is ported verbatim.
  - `opAssetSelected` and `sendInputLotEvent` handlers are **not** ported (no operation header, no input lots on this page).
- **Rationale**: This handler + method are the create/update functionality the user asked to move; they are inseparable from each other and from the popup handshake. The adaptations are mechanical namespace changes; the ordering/filtering semantics proven in specs 005/007 are untouched.
- **Alternatives considered**: Rewriting lot creation on top of `custom.ops.receiving.receiveOrder()` — rejected for this feature: that module function implements a different, single-lot create-then-transfer flow with its own validation/locking, and replacing the proven popup handshake with it is a behaviour change requiring its own spec, not a relocation.

### R6. Atomic swap: remove the embedding in the same change as adding the page handler

- **Decision**: The implementation replaces `EmbeddedView` with the inline subtree (R1) and adds the page's `sendOutputLotEvent` handler in one change; only after Gateway verification (quickstart V1–V13) is the `components/lotOperationEditor` directory (view + resource + thumbnail) deleted, still within this feature's change set.
- **Rationale**: All message handlers in play are page-scoped. If the embedded editor and the inline page handler were ever loaded together, one popup Save would be processed by both — two `executeLotOperation` calls, duplicate lots. Removing the embedding before/atomically with adding the handler, with a static assertion that exactly one `sendOutputLotEvent` handler exists in `kanoaCustomCore`, makes double-processing structurally impossible. Deleting the directory after verification (but in the same feature) keeps a rollback point in git history without leaving a second live copy.
- **Alternatives considered**: Keep the editor view in the project "just in case" — rejected: an orphaned second copy invites drift and accidental re-embedding; git history is the rollback mechanism (Principle I).

### R7. Lot editor popup unchanged (comment-only touch allowed)

- **Decision**: `components/outputLotEventEditor` keeps its path, popup id `outputLotEditor`, params contract (`params.value` fields), defaults and handlers exactly as today. The only permitted touch is comment text that names the lot operation editor as the caller (now stale), updated to name Receive Material; no string that affects behaviour may change, and if the touch causes unrelated export churn it is dropped.
- **Rationale**: The popup already communicates purely via page messages and params (specs 005/010); nothing in it depends on the caller being an embedded view. Minimising its diff keeps the regression surface at the proven minimum.
- **Alternatives considered**: Updating the popup's reply comment/handlers for the new caller — rejected as unnecessary churn; the handshake is caller-agnostic by design.

### R8. Defaults for ported custom properties: null-safe shapes, no copied session snapshots

- **Decision**: New page custom properties initialise as: `display = {allowInputLots: false, allowOutputLots: false}`; `outputLotEvents = {data: [], selection: {col: null, data: [], row: null}}`; `security = {config: {}, userCRUD: null, userId: null}` (the ported `userAction` transform already null-checks both fields, and `waitOnAll` holds dependent bindings until the security binding evaluates); `lotOperationEventInfo` = the editor's row keys with all-null values. The `lotOperations` dataset snapshot is copied from the editor view (generic enabled-operations data, re-evaluated by its `now(0)` binding on load) so the `display` transform never receives a non-dataset placeholder.
- **Rationale**: The editor view's saved defaults are one Designer session's state (e.g. a specific user's CRUD assets in `security`, `assetId = 7`/TRUCK01 in `lotOperationEventInfo`). Copying those snapshots into the page would bake a stranger's session into production defaults — the bindings overwrite them on load, but an operator action in the first moments (or a binding hiccup) must never see them. Null-safe shapes make the pre-binding state inert and correct-typed.
- **Alternatives considered**: Copying all editor defaults verbatim for a byte-identical transplant — rejected for the user/session-bearing properties above; the operations dataset snapshot is the one exception because its shape (a dataset) is required by `system.dataset.toPyDataSet` in the display transform.

### R9. Editing and export method

- **Decision**: Transplant either by Designer copy/paste (subtree + bindings + root scripts) or by scripted JSON manipulation of the exported `view.json`, then open in Designer, verify, and export so `resource.json` signatures are regenerated by Ignition itself. The JSON file format is Gateway-export format (2-space indent, Gson HTML-safe string escapes); a scripted transplant MUST reproduce that formatting so the diff shows only the moved content, and MUST be validated with `python3 -m json.tool` plus the quickstart Step 1 assertions before any Gateway test.
- **Rationale**: Principle I — the repository is the source of truth; whatever the method, the committed state must be the exported files (`view.json` + `resource.json` for the touched view, deletion of the removed view's files), reproducible from a clean checkout.
- **Alternatives considered**: Hand-editing JSON without Designer re-export — rejected: `resource.json` modification signatures would go stale and the next Designer save would produce unrelated churn.

### R10. Verification follows the spec's Testing section exactly

- **Decision**: Verification = quickstart Step 1 static checks + V1–V13 manual Gateway scenarios on disposable orders + the mapped prior-spec regressions (005/007/008/010/013/015), with evidence recorded under `specs/016-inline-output-lots/evidence/` per spec.md. No automated Perspective harness exists in the repository.
- **Rationale**: Principle V. The risk profile of this feature (double-processing, earlier-lot corruption, silent behaviour drift) is exactly what the V-scenarios were written to catch, and each maps to a failure mode found in research (R5/R6) or a prior spec's regression surface.
- **Alternatives considered**: Relying on static checks alone — rejected: page-scope message behaviour and binding re-evaluation order (R3 write-back) can only be proven live.
