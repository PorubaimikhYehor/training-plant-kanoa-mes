# Feature Specification: Receive Material Order Cards on the Production Page

**Feature Branch**: `015-receive-material-order-cards`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "I want to use the variant 6 from POC branch on Receive material page. on top of Outputs Lots table I want to see the Order, material and quantities cards. remove the next fields from view (they repeted in the cards): order #, Title, Target Quantity, DUe Date, Status, Actual Qty. Quantities calculation: Target - from order, Actual - Sum of lots quantities related to the order, Remaining - Max(Target - Actual, 0). Quantities should be calculated on create/update/remove lots."

Clarifications recorded during specification (2026-12-21, from the variant 6 POC iteration on branch `POC`, commit `e9447cd`):

- **Design source is variant 6**, the productionized follow-up of the spec 014 proof of concept: Order and Material cards side by side with floating card titles in the lot-operation-editor `lblTitle` style, three separate quantity cards, bold order number / material name without their captions, Due Date and status on the Order card's bottom line, Title and Description values without their captions, quantity values centered in their cards with floating titles like the other cards.
- **Production data, not mock**: in the POC the status colour was resolved from the database by status name and all other values were mock. On the production page every card value comes from the opened order and its lots; no mock order remains.

## Context (current behavior)

- The production Receive Material page (`training/receiveMaterial` in `kanoaCustomCore`) today shows the order as flat label–value rows above the lot operation editor: Order #, Title, Target Qty, Due Date, Status (status as plain uncolored text). Below the editor it shows a Destination Tank selector, an editable **Actual Qty** entry field, and Confirm/Back buttons.
- The embedded lot operation editor (`components/lotOperationEditor`) contains the Input Lots and Output Lots sections; operators create, edit and delete output lots (received lots) there, entering each lot's quantity in the editor. The editable Actual Qty field on the Receive Material page is not consumed by the lot editor or by Confirm — Confirm transfers the order's lots to the selected tank and closes the order.
- The page already loads the cumulative already-received quantity for the order at startup (the sum of the order's enabled Receive output lot-event quantities) and uses it for its fully-received checks. The quantity cards reuse that same total as "Actual".
- The order data the page loads already carries the material name, order title, target quantity and unit, status name, and due date. The Material card's Description is the material's own description, which is distinct from the order title (today the page falls back to the material description only when the order has no title).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See order, material and quantity cards at the top of Receive Material (Priority: P1)

As a receiving operator, I want to see the order information as cards (Order, Material, and the three quantities) above the lot/output-lots area of the Receive Material page, in the variant 6 design, so that I can verify the order, material and remaining work at a glance in the form already approved in the POC.

**Why this priority**: This is the feature. Without the cards replacing the flat header rows, there is no production adoption of the approved design.

**Independent Test**: Open Receive Material for an in-progress order with received lots. Verify the Order card (bold order number, title, due date, colored status on the bottom line), the Material card (bold material name, description) side by side in one line, and three separate quantity cards (Target / Actual / Remaining, values centered, floating titles like the other cards) above the lot editor / Output Lots table; then confirm receipt through the unchanged flow.

**Acceptance Scenarios**:

1. **Given** an eligible order opened on Receive Material, **When** the page loads, **Then** the Order card shows the bold order number (no "Order Number" caption), the full title (no "Title" caption), the due date, and the status as a chip in the order's system status colour, with Due Date and Status on the card's bottom line.
2. **Given** the same order, **When** the page loads, **Then** the Material card, on the same line as the Order card, shows the bold material name (no "Name" caption) and the material description (no "Description" caption).
3. **Given** the same order, **When** the page loads, **Then** three separate quantity cards show Target Quantity from the order, Actual Quantity as the sum of the order's lot quantities, and Remaining Quantity as target minus actual (never negative), each value centered in its card with its floating card title.
4. **Given** the cards section, **When** it is compared with the lot editor below it, **Then** the cards sit above the Output Lots table area, and the cards use the same top margin / floating-title spacing as each other.
5. **Given** a Closed order opened in review mode, **When** the page loads, **Then** the same cards show the order's final values read-only, with no editable field anywhere in the cards.

---

### User Story 2 - Quantities recalculate when lots change (Priority: P1)

As a receiving operator, I want the Actual and Remaining quantities to update immediately when I create, edit, or remove a lot for the order, so that the cards always show the true received total without reopening the page or doing mental arithmetic.

**Why this priority**: The cards would mislead the operator (and risk over-receiving) if Actual/Remaining were only correct at page load.

**Independent Test**: With an order that has received lots, create a new output lot, then edit its quantity, then delete it — after each action the Actual card equals the sum of the order's lot quantities and Remaining equals target minus Actual (floored at zero), with no page reload.

**Acceptance Scenarios**:

1. **Given** an open order with existing lots, **When** the operator creates a new lot for the order in the lot editor, **Then** Actual increases by that lot's quantity and Remaining decreases by the same amount, immediately, without reloading the page.
2. **Given** an open order with lots, **When** the operator edits a lot's quantity, **Then** Actual reflects the new lot quantity (the delta only) and Remaining adjusts accordingly.
3. **Given** an open order with lots, **When** the operator removes a lot, **Then** Actual decreases by that lot's quantity and Remaining increases by the same amount.
4. **Given** lots whose quantities sum to exactly the target, **When** the cards are displayed, **Then** Remaining shows zero in the order unit; **Given** lots summing above the target, **Then** Remaining still shows zero, never a negative value.
5. **Given** a lot change whose new total cannot be loaded, **When** recalculation fails, **Then** the operator sees a visible error and the stale quantity is not presented as current truth (the page tells them to reconcile/refresh rather than silently keeping wrong numbers).

---

### User Story 3 - Duplicated header fields are gone, receiving flow unchanged (Priority: P2)

As a receiving operator, I want the old flat fields that the cards now show (Order #, Title, Target Quantity, Due Date, Status, and the editable Actual Qty entry) removed from the page, so the page has one source of truth per fact — while lot editing, tank selection, Confirm, Back, and Closed-order review keep working exactly as before.

**Why this priority**: Leaving the duplicated fields would keep two disagreeing displays and a dead editable field; but the removal must not break the proven receiving flow.

**Independent Test**: Open Receive Material and verify none of the six removed fields are visible anywhere on the page; then create/edit lots, select a tank, and Confirm receipt exactly as before, and open a Closed order to verify review mode still blocks every edit.

**Acceptance Scenarios**:

1. **Given** the Receive Material page, **When** it is displayed, **Then** there is no Order #, Title, Target Qty, Due Date, or Status flat row and no editable Actual Qty field anywhere on the page — those facts exist only in the cards.
2. **Given** an in-progress order, **When** the operator creates lots in the editor, selects a destination tank, and presses Confirm, **Then** the lots are transferred and the order closes exactly as before this feature (including the existing ERP completion notification).
3. **Given** a Closed order in review mode, **When** the page is displayed, **Then** Confirm is absent and lot/tank edits remain disabled, exactly as before, with the cards showing the final quantities.

---

### Edge Cases

- **Order with no lots yet**: Actual shows zero, Remaining equals Target.
- **Fully received order**: Actual equals Target, Remaining shows zero; the page's existing fully-received protection applies as before.
- **Lots summing above target**: Remaining is floored at zero, never negative; no invented values.
- **Missing values**: no due date → "Unavailable" (existing project wording); missing target → quantity fields show "Unavailable" rather than a fabricated remaining value, matching existing page behavior.
- **Long values**: order number up to 30 characters, material name up to 30 characters, title up to 200 characters — all remain fully readable in the cards (variant 6 already handles these lengths).
- **Status without a colour / unknown status**: neutral presentation, no error (variant 6 fallback).
- **Both themes and widths**: cards stay legible in light/dark Kanoa themes; Order+Material wrap to stacked on narrow widths without horizontal scrolling.
- **Production isolation is lifted for this feature only**: unlike the POC, this feature deliberately changes the production Receive Material page; the Receiving Orders Schedule and all other pages are unchanged.

## Requirements *(mandatory)*

### Functional Requirements

**Cards on the production page**

- **FR-001**: The Receive Material page MUST show, above the lot editor (Output Lots table area), the variant 6 card section ported from the `POC` branch: an Order card and a Material card side by side in one line, followed by three separate quantity cards.
- **FR-002**: Each card MUST carry a floating card title in the lot-operation-editor `lblTitle` style (card title sitting on the card border), and all cards MUST use the same top margin/spacing so titles have the same empty space above their cards.
- **FR-003**: The Order card MUST show, read-only: the order number in bold with no caption, the full order title with no caption, the due date, and the status as a chip in the order's system status colour on the card's bottom line together with the due date.
- **FR-004**: The Material card MUST show, read-only: the material name in bold with no caption, and the material description with no caption. The description MUST be the material's description, shown independently of the order title.
- **FR-005**: The three quantity cards MUST show Target Quantity, Actual Quantity, and Remaining Quantity, each as a centered value in its own card with a floating title like the other cards, each together with the order's unit of measure and the project's usual number formatting.
- **FR-006**: The status chip colour MUST come from the order's configured system status colour (the same source the Receiving Orders Schedule uses), with contrasting text; no mock or invented colour may remain.

**Removed duplicate fields**

- **FR-007**: The flat Order #, Title, Target Qty, Due Date, and Status rows MUST be removed from the Receive Material page; those facts MUST exist only in the cards.
- **FR-008**: The editable Actual Qty entry field MUST be removed from the page. Lot quantities continue to be entered in the lot editor, and Actual Quantity in the cards is display-only.

**Quantity calculation and recalculation**

- **FR-009**: Target Quantity MUST be the order's target quantity. Actual Quantity MUST be the sum of the quantities of the lots related to the order (enabled Receive output lots for that order). Remaining Quantity MUST equal max(Target − Actual, 0) and MUST be derived, never stored or entered.
- **FR-010**: Quantities MUST be recalculated on every lot create, update, and remove for the order, without reloading the page, so the cards always reflect the current lot list.
- **FR-011**: When the recalculated total cannot be loaded, the page MUST surface a visible error instead of presenting stale quantities as current.

**Unchanged receiving behavior**

- **FR-012**: Lot editing, destination tank selection, Confirm (transfer + close + existing ERP completion notification), Back, and Closed-order read-only review MUST behave exactly as before this feature; the cards MUST NOT add any editable input or write of their own.
- **FR-013**: Existing protections MUST keep working: ineligible/no-order states, fully-received blocking, unit/target validation, and review-mode disabling of edits.
- **FR-014**: All other pages (including the Receiving Orders Schedule) MUST be unchanged.

### Key Entities *(include if feature involves data)*

- **Order (production)**: the opened receiving order — order number, title, due date, status name and its system status colour, target quantity and unit.
- **Material**: the order's material — name and its own description.
- **Received lots**: the order's enabled Receive output lots; their quantities sum to Actual Quantity.
- **Quantity cards**: Target (from the order), Actual (derived sum of lots), Remaining (derived `max(Target − Actual, 0)`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On Receive Material, 100% of the variant 6 card values (order number, title, due date, status chip, material name, material description, target, actual, remaining) are present, correct against the opened order and its lots, and readable at maximum lengths (30/200/30) with no overlap or horizontal scrolling.
- **SC-002**: After each lot create, edit, and remove in a live session, Actual equals the sum of the order's lot quantities and Remaining equals `max(Target − Actual, 0)` — verified in 3 of 3 actions without page reload.
- **SC-003**: None of the six removed fields (Order #, Title, Target Qty, Due Date, Status rows; editable Actual Qty) is visible anywhere on the page: count of those fields on the production page is zero.
- **SC-004**: A full receiving flow (create lots → tank → Confirm) and a Closed-order review open both complete with the same outcomes as before this feature, including exactly one ERP completion notification on close.
- **SC-005**: The status chip matches the system status colour for the displayed status in 100% of checks (including a missing/unknown colour fallback without error).

## Assumptions

- **Placement**: "on top of Outputs Lots table" is implemented as the card section directly above the embedded lot operation editor on the Receive Material page (the editor contains the Output Lots table), replacing the flat header rows in that same top area. Moving the Input Lots section is out of scope.
- **Variant 6 is the design source** (branch `POC`, commit `e9447cd`); its mock data is replaced by the opened order's live data, and its DB status-colour lookup is satisfied by the order's system status colour carried with the order.
- **Actual = sum of persisted lots**: quantities are summed from the order's enabled Receive output lot events (the same total the page already loads at startup), recalculated when the lot editor reports a lot change — not summed from unsaved editor rows.
- **Removing the editable Actual Qty field is safe** because neither the lot editor nor Confirm consumes it today; lot quantities are entered in the lot editor. Confirm's existing tank + lots-present gating is unchanged.
- **Material Description** is the material's item description, distinct from the order title; previously the page only fell back to it when the order title was empty.
- **Constitution**: this is a production change to an existing approved custom page and its existing custom receiving module (spec 013 approval already covers extensions of that module); no new custom components/methods beyond extending the order summary with the material description and status colour it already loads canonically. Principle VI prior approval applies to that extension in the plan phase, following precedent.

## Dependencies

- `specs/014-receive-material-order-cards` (POC) and branch `POC` variant 6 — design source only.
- `specs/013-order-start-strt-review` — order-start/entry, Closed review mode, and the Receiving Orders Schedule status presentation the cards must match.
- `specs/005-receive-lot-operation-editor`, `specs/007-show-order-received-lots`, `specs/008-confirm-receipt-close-order` — lot editor, received lots, and Confirm behavior that must remain unchanged.
- Production Receive Material page and its receiving module in `kanoaCustomCore` — the only production surfaces this feature changes.
