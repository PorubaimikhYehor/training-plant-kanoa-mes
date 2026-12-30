# Feature Specification: Inline Output Lots on Receive Material

**Feature Branch**: `016-inline-output-lots`

**Created**: 2026-12-22

**Status**: Implemented — live verification 2026-12-30 (see evidence/); Designer re-export of `resource.json` (tasks.md T010) still pending

**Input**: User description: "page Receive Material. Now Output lots is embeded view. From the embeded view we use only output lots. I want to copy the element Output Lots to Receie Material page. I also want to copy functionallity of create/update lots and etc. Research the kanoa custom project to find the way to do that. Pluses and minuses of that aproach" — followed by the decision: copy the `flxOutputLots` element to `training/receiveMaterial`, move the needed create/update/delete lot functionality with it, and remove `components/lotOperationEditor` (approach A1 from the research: verbatim inline move, behaviour-preserving).

## Background

The Receive Material page (`training/receiveMaterial` in `kanoaCustomCore`) today embeds the lot operation editor (`components/lotOperationEditor`) and uses only its Output Lots section: the operation header is hidden, Input Lots never shows for the Receive operation, and the editor's own Save/Clear/Close actions are hidden. Everything the operator does with lots — listing previously received lots, adding a lot with **+**, editing with the pencil, deleting — happens inside that embedded view, including its lot save handshake with the lot editor popup (`components/outputLotEventEditor`).

The embedded lot operation editor has exactly one consumer in `kanoaCustomCore`: the Receive Material page. This feature makes Output Lots (and its lot create/update/delete behaviour) a direct part of the Receive Material page and removes the now-unused embedded lot operation editor, so the page owns the only copy of this behaviour. Operator-visible behaviour must not change: this is a relocation of an existing, verified workflow (specs 005, 007, 008, 010, 013, 015), not a redesign.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Receive lots directly on the Receive Material page (Priority: P1)

As a receiving operator, I want the Output Lots section — including its **+** action and the lot editor it opens — to be part of the Receive Material page itself, so that I record received lots exactly as today without the page delegating that section to an embedded lot operation editor.

**Why this priority**: This is the core of the request. Without it the feature delivers nothing; every other story is preserving behaviour that already works through the embedded view.

**Independent Test**: Open Receive Material for an in-progress order, add a valid lot with **+**, save it, and verify it appears in the Output Lots table exactly once with the order's item and unit and an RCV lot number — with no page reload and no other part of the page changed (order/material/quantity cards, tank selector, Confirm/Back).

**Acceptance Scenarios**:

1. **Given** an eligible order opened on Receive Material with capability to create lots, **When** the page loads, **Then** the Output Lots section is shown on the page with the same columns as today (Lot #, Item, Qty, UOM, Lot State, Location, Time), with no operation selector, no Input Lots section, and no lot-operation Save/Clear/Close actions visible.
2. **Given** the page shows Output Lots, **When** the operator selects **+**, **Then** the lot editor opens with the order's item and unit preselected, an RCV lot number preview, and the order number already filled; the operator can still change or clear the item/unit before saving.
3. **Given** a valid lot entered in the editor, **When** the operator saves, **Then** the lot is recorded for the order under the Receive operation, the editor closes, and the new lot appears in the Output Lots table without reloading the page.
4. **Given** a lot being saved, **When** recording fails, **Then** the editor stays open with the entered values, an explanation is shown, and saving again after correction records the lot once only.

---

### User Story 2 - Maintain lots received earlier (Priority: P2)

As a receiving operator, I want to edit and delete lots that were received for the order in earlier visits directly from the Receive Material page, exactly as I can today, so that partly received orders can be corrected across visits without duplicate or moved lots.

**Why this priority**: Receiving is multi-visit; losing or corrupting earlier lots would silently break traceability and confirmed quantities. This story protects the behaviour established in spec 007.

**Independent Test**: Open an order that already has received lots from earlier visits. Verify the table lists all of them newest first; edit the quantity of an earlier lot and verify it updates in place (same lot, event and time); delete a lot and verify it disappears; verify no lot is duplicated or moved into the current visit's group in any step.

**Acceptance Scenarios**:

1. **Given** an order with lots received in earlier visits, **When** Receive Material opens, **Then** Output Lots lists every lot previously received for that order (newest first) together with lots added in the current visit, with no extra operator action.
2. **Given** a listed lot from an earlier visit, **When** the operator edits it (for example its quantity) and saves, **Then** the lot is updated in place keeping its own receipt event, time and location, and it is not copied into the current visit's group.
3. **Given** a listed lot from an earlier visit, **When** the operator tries to change its item or unit, **Then** the save is refused with a clear explanation and the lot is unchanged.
4. **Given** a selected lot in the table, **When** the operator deletes it, **Then** the lot is removed, the table refreshes, and the page's quantity totals reflect the removal.
5. **Given** lots recorded during one visit, **When** several lots are saved, **Then** they are grouped exactly as today and earlier lots are never moved or duplicated by a later save.

---

### User Story 3 - Review mode and receipt confirmation unchanged (Priority: P3)

As a receiving operator or reviewer, I want Closed-order review and the Confirm receipt flow on Receive Material to behave exactly as today after the move, so that read-only inspection remains safe and closing an order is unaffected.

**Why this priority**: These behaviours are established (specs 008, 013, 015) and must survive the relocation unchanged; they are lower priority only because the relocation itself (US1/US2) is the feature's purpose.

**Independent Test**: Open a Closed order on Receive Material and verify every lot action is disabled while lots remain visible; then open an in-progress order, verify the quantity cards recalculate after each lot create/edit/delete, and Confirm receipt with a tank selected exactly as before.

**Acceptance Scenarios**:

1. **Given** a Closed order opened for review, **When** the page loads, **Then** the Output Lots table shows the received lots and **+**, edit and delete are all disabled (visible but not usable), and no lot can be created, changed or deleted.
2. **Given** a user without lot creation/editing capability, **When** Receive Material loads, **Then** the lot actions they are not permitted to use are not available, while the lots themselves remain readable.
3. **Given** lot quantities shown in the table, **When** the operator creates, edits or deletes a lot, **Then** the Actual and Remaining quantity cards update to match the table without a page reload.
4. **Given** at least one lot in Output Lots and a Destination Tank selected, **When** the operator confirms receipt, **Then** the existing confirm flow runs unchanged (lots moved to the tank, order closed, operator leaves the page); with no lots or no tank, Confirm stays hidden as today.

---

### Edge Cases

- **Save pressed twice / retry after failure**: a second Save click while a save is in flight, or a retry after a failed save, MUST NOT create a duplicate lot; a serial number consumed by a failed attempt may be skipped (existing behaviour) but the operator is told the outcome.
- **First lot of a visit vs. later lots**: the first lot saved in a visit and subsequent lots MUST be recorded consistently — no lot is lost because the table was empty when **+** was pressed, and no lot reuses another lot's identity.
- **Order status changes while the page is open**: if an order becomes Closed (review-only) after the page loaded, lot mutations MUST stop being possible rather than being recorded against a closed order.
- **Receive operation not configured**: if the Receive operation cannot be resolved, Output Lots MUST NOT offer a working **+** that records lots under a wrong or missing operation.
- **Fully received order**: when received quantity reaches the target, the existing "fully received" blocking state applies exactly as today; the move MUST NOT reopen receiving.
- **Deleting the last lot**: the table empties, totals return to zero received, and Confirm hides again as today.
- **Operator with a selected row cleared**: edit/delete MUST be unavailable when no lot is selected, as today; clearing the selection MUST NOT delete anything.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Receive Material page MUST present the Output Lots section as part of the page itself — same table columns (Lot #, Item, Qty, UOM, Lot State, Location, Time) and same **+** / edit / delete / clear-selection actions — without presenting any other part of the lot operation editor (no operation selector, Input Lots, or editor Save/Clear/Close actions).
- **FR-002**: When Receive Material opens for an order, Output Lots MUST list every lot previously received for that order across earlier visits, newest first, together with lots added during the current visit, with no operator action.
- **FR-003**: Selecting **+** MUST open the existing lot editor popup with the order's item and unit preselected, an RCV lot number, and the order number filled in; the operator MUST still be able to change or clear item and unit before saving, and editing an existing lot MUST show that lot's own item and unit (no order defaults imposed).
- **FR-004**: Saving a valid new lot MUST record it once, linked to the order under the Receive operation, close the editor, and show the lot in the table without reloading the page.
- **FR-005**: If recording a lot fails, the editor MUST stay open with the entered values and show the reason; a corrected retry MUST record the lot exactly once (no duplicates from repeated clicks or retries).
- **FR-006**: Editing a lot received in the current visit MUST update that lot; editing a lot received in an earlier visit MUST update it in place, preserving its receipt event, time and location, and MUST NOT move or copy it into the current visit's group. Item and unit of an earlier lot MUST NOT be changeable from Receive Material.
- **FR-007**: Deleting a selected lot MUST remove it and refresh the table immediately, with the same operator experience as today (no new confirmation step introduced).
- **FR-008**: Lot create/edit/delete MUST be available only to users permitted to manage lots, and MUST be disabled (but visible) when the opened order is in read-only review (Closed). Closed-order review MUST be decided from the order's canonical status at page load, never from navigation parameters alone.
- **FR-009**: After every lot create, edit or delete, the page's quantity cards (Actual, Remaining) and lot count MUST recalculate to match the lots recorded for the order, without a page reload; on reload failure the cards MUST show the existing unavailable/error state rather than a stale number presented as current.
- **FR-010**: Confirm receipt behaviour MUST be unchanged: Confirm is shown only with at least one lot in Output Lots and a Destination Tank selected, and confirming moves the order's lots to the tank and closes the order as today.
- **FR-011**: The embedded lot operation editor MUST no longer be used by Receive Material, and the standalone `components/lotOperationEditor` view MUST be removed once the inline Output Lots behaviour is verified, so that exactly one copy of the Output Lots behaviour exists and a single lot save can never be processed twice. The lot editor popup view itself remains in use unchanged.
- **FR-012**: No other screen MUST change behaviour: the Receiving Orders Schedule, Pending Transfers, vendor-managed lot screens, and any other page keep their current behaviour.

### Key Entities *(include if feature involves data)*

- **Receiving order**: the order being received on the page; supplies item, unit, order number, target quantity and canonical status (edit vs. review). Unchanged by this feature.
- **Output lot (received lot)**: a quantity of material received for an order, shown as one Output Lots row (lot number, item, quantity, unit, state, location, time). Created, edited and deleted from the page; belongs to a receipt (lot operation) event.
- **Receipt event (current visit group)**: the grouping under which lots saved during one visit are recorded. Lots from earlier events keep their own event when edited. Grouping semantics are preserved, not redesigned.
- **Lot editor session**: one opening of the lot editor popup for creating or editing a single lot; carries the same defaults (order item/unit on create, RCV serial, location) as today.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of verification runs, an operator can go from **+** to seeing the saved lot in Output Lots in under 1 minute, with the lot appearing exactly once.
- **SC-002**: Across the verification scenarios for create, failed-save retry, double-click save, edit and delete, the number of duplicate lots recorded is 0.
- **SC-003**: For an order with lots from earlier visits, 100% of those lots are listed on open (newest first), and editing an earlier lot's quantity leaves its event, time and location unchanged in 100% of checks.
- **SC-004**: After every create/edit/delete during verification, Actual equals the sum of Output Lots quantities and Remaining equals max(Target − Actual, 0) in 100% of observations, with no page reload.
- **SC-005**: For a Closed order in review, 0 lot mutations (create/edit/delete) can be completed, while all received lots remain readable.
- **SC-006**: The regression scenarios of the prior receiving features (005, 007, 008, 010, 013, 015) pass unchanged on Receive Material, and no other screen's behaviour changes.

## Testing

This feature is a behaviour-preserving relocation, so its testing is regression testing: prove the inline Output Lots on Receive Material behaves exactly as the embedded editor did, and that removing the embedded editor breaks nothing else. Per Constitution Principle V, the feature is not done until every scenario below passes on the local Gateway (or any failure is documented with evidence); there is no automated Perspective test harness in the repository, so manual Gateway scenarios with recorded evidence are the verification path, as in specs 005/007/013/015. The executable scenario list, with steps and expected results per scenario, is maintained in [quickstart.md](quickstart.md) and MUST be kept in sync with this section.

### Test levels

1. **Static checks (no Gateway, run first)**: every edited view file is valid JSON; Receive Material contains the inline Output Lots section and no longer references the embedded lot operation editor; exactly one live copy of the lot save behaviour exists (one handler answering a lot save, so one save can never be processed twice); the lot editor popup view is still present and unchanged in behaviour; no file under `kanoaAPP` or `KANOA_SCRIPTS` is modified; the removed `components/lotOperationEditor` view is absent and nothing in `kanoaCustomCore` still references it.
2. **Manual Gateway scenarios (V1–V13 in quickstart.md)**: run against disposable orders on the local stack, covering create, save-failure retry, edit (current and earlier lots), delete, quantity recalculation, permissions, review mode, fully-received blocking, and the Confirm flow. Seed orders MUST NOT be used; test lots created during verification are recorded by lot number in the evidence so they can be recognised later.
3. **Regression pass**: the relevant scenarios of specs 005 (editor defaults and save handshake), 007 (earlier lots), 008 (Confirm visibility and close), 010 (item/unit prefill on **+** only), 013 (edit vs. review access modes) and 015 (quantity cards) MUST pass unchanged on the page; the Receiving Orders Schedule, Pending Transfers and vendor lot screens MUST be smoke-checked for unchanged behaviour (FR-012).

### Scenario coverage

| Scenario | Proves |
|---|---|
| V1 Page structure on open (Output Lots inline, no editor chrome, earlier lots listed) | FR-001, FR-002; US1-1, US2-1 |
| V2 Create lot (**+** defaults, save, appears once, no reload) | FR-003, FR-004; US1-2/3; SC-001 |
| V3 Failed save retry + double-click save (no duplicate) | FR-005; SC-002 |
| V4 Edit a current-visit lot | FR-006 (first clause) |
| V5 Earlier lots: list, edit in place, item/unit change refused | FR-002, FR-006; US2-1/2/3; SC-003 |
| V6 Several lots in one visit (grouping preserved, nothing moved/duplicated) | FR-006; US2-5 |
| V7 Delete (incl. clear-selection and deleting the last lot) | FR-007; US2-4; edge cases |
| V8 Quantity cards recalculate after create/edit/delete | FR-009; US3-3; SC-004 |
| V9 User without lot permission (actions unavailable, lots readable) | FR-008; US3-2 |
| V10 Closed order review (lots visible, all lot actions disabled) | FR-008; US3-1; SC-005 |
| V11 Fully received order stays blocked | Edge case; FR-009/FR-010 surroundings |
| V12 Confirm regression (visibility rule, transfer + close, schedule consistency) | FR-010; US3-4 |
| V13 Removal regression (no page references the removed editor; other screens unchanged) | FR-011, FR-012; SC-006 |

### Evidence

- Results recorded per scenario under `specs/016-inline-output-lots/evidence/` (one file per user story, following prior specs), including: order used, lot numbers created/edited/deleted, quantity-card values before/after each mutation, and pass/fail per scenario.
- Any failure MUST include the operator-visible message, the lot/order identifiers involved, and relevant Gateway log excerpts (no credentials or secrets), following the logging expectations of Constitution Principle V.
- The static-check output (JSON validity, single-save-handler assertion, diff scope guard showing no `kanoaAPP`/`KANOA_SCRIPTS` change) is recorded with the first evidence file.

## Assumptions

- **Approach**: A1 from the preceding research — a behaviour-preserving (verbatim) move of the Output Lots element and its lot create/update/delete behaviour into the Receive Material page, followed by removal of `components/lotOperationEditor`. Rewriting/simplifying the behaviour, or extracting a new shared embeddable view, are explicitly not this feature.
- **Lot editor popup unchanged**: the existing lot editor popup, its fields and defaults (RCV serial, per-lot location/time, order link) are reused as-is; only the caller side moves onto the page.
- **Page surroundings unchanged**: order/material/quantity cards, Destination Tank selector, Confirm/Back actions, schedule entry and ERP start/complete notifications behave exactly as today.
- **Only consumer**: `components/lotOperationEditor` is used solely by Receive Material in `kanoaCustomCore` (verified by searching the project), so removing it affects no other page.
- **Governance**: the move relocates already-approved custom copies (spec 005 approval) into the already-customised Receive Material view and deletes the source copy; no new component or method is introduced. The plan stage MUST record the Principle VI evaluation and confirm no `kanoaAPP` or `KANOA_SCRIPTS` path is touched (Constitution Principles II and VI).
- **Removal timing**: `components/lotOperationEditor` is removed in the same change once the inline behaviour is verified on the local Gateway, so no point in time has two live copies answering the same lot save.
- **Users and scale**: unchanged — authorised receiving operators and reviewers, one operator session per screen load, existing authentication and lot permissions reused.
- **Dependencies**: the prior features' behaviours are the baseline to preserve (005 receiving editor defaults/save handshake, 007 earlier lots, 008 confirm/close, 010 item/unit prefill, 013 edit/review access modes, 015 quantity cards). KanoaMES lot APIs remain the only data path; no schema change is in scope.

## Out of Scope

- Redesigning the lot editor popup form, the Output Lots columns, or any visual design.
- Changing lot recording, transfer, genealogy or order-closing business rules.
- Input Lots, operation selection, or any other part of the lot operation editor beyond its Output Lots section.
- Changes to the Receiving Orders Schedule, Pending Transfers, vendor views, or ERP messaging.
- Reusing the inline Output Lots section on any other page.
