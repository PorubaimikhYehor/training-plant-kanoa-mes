# Feature Specification: Receive Material Order Cards (Proof of Concept)

**Feature Branch**: `014-receive-material-order-cards`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "Create request for spckit for next requirement. I want to redesign receive material page. I want to see the order information as a card. First card should contain order number, order title, order due date, and order status. Status should be colored. Second card should contain target quantity, actual quantity, and remaining quantity. All fields in the card will be read-only. Order number can contain 30 symbols. Title can contain 200 symbols. Material can contain 30 symbols. Format of due date should be like usually in the project. The card should use Kanoa style. To identify Kanoa style, check Kagen repository, check Kanoa docs repository in ../kanoa-docs, and if needed, check kanoa.ai website. I want to see the five variants of page. Create the new folder for the task in the Kanoa custom project => perspective => views => testing. I want to see five variants of the page."

Clarifications recorded during specification (2026-12-20):

- **Branch-only proof of concept**: the work is done on this feature branch only. It is a design proof of concept for evaluation, not a production change.
- **Variant scope — cards on a minimal shell**: each variant shows the page title and a Back button for context, plus the two cards. Receiving controls (lot operation editor, destination tank selector, editable Actual Quantity entry, Confirm) are **not** copied into the variants.
- **Mocked data, everything read-only**: the variants display mock (sample) data. Every field in both cards is read-only display text; there are no editable inputs in the variants.
- **Material is shown**: the first card contains Material in addition to the four originally listed fields, and all variants use identical sample data so the designs can be compared directly.

## Context (current behavior and style evidence)

- The production Receive Material screen (`training/receiveMaterial`, in `kanoaCustomCore`) today shows the order as flat label–value rows: Order #, Title, Target Qty, Due Date, Status. Status is plain, uncolored text. There is no card grouping, and no quantities card: Target Qty is one row, and the already-received quantity is not displayed as a summary (the editable "Actual Qty" entry field is an operator input, a different thing).
- The order data the page already loads carries more than the flat rows show: the receiving order summary includes the material (`itemName`), the order number, the title (work order title with item description as fallback), the target quantity and its unit, the status name, and the due date. This feature reuses that same field set — presented as cards — rather than introducing new order data.
- **Due date convention in this project**: the Receiving Orders Schedule shows the due date as a calendar date only, `MM/DD/YYYY`, and Receive Material was aligned to the same format and the same "Unavailable" placeholder when no due date exists (see `specs/006-receive-material-due-date`). The variants follow that convention.
- **Status color convention in this project**: on the Receiving Orders Schedule, each order's status is shown as a colored element whose background is the order's Kanoa status color, with text in a contrasting color chosen for legibility on that background. The variants follow the same convention: status color comes from the order's configured Kanoa status color, not from colors invented per screen.
- **Kanoa style evidence used for this spec**: the native Kanoa application views and style classes in `kanoaAPP` (the `kanoa/container`, `kanoa/font/*` and button style families already used by the current Receive Material page, and the native card pattern `kanoa/mes/templates/display/flxContentCard` — surface background, thin outline border, rounded corners, generous padding), the Kanoa documentation in `../kanoa-docs` (themes: both light and dark mode are supported and switchable), and kanoa.ai (checked; it is a product/marketing site and defines no screen layout rules). No "Kagen" repository was found in this repository, in `../kanoa-docs`, or locally under `~/Projects`; if it becomes available, its style guidance should be reconciled with the native Kanoa patterns above at planning time, with the native patterns taking precedence per the project constitution.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Compare five card designs for the order header (Priority: P1)

As the requester evaluating a redesign, I want to open five variants of the Receive Material page, each presenting the order information as cards in a Kanoa style but with a visibly different layout, so that I can compare them side by side, pick one (or none), and only then invest in production work.

**Why this priority**: This is the entire purpose of the proof of concept. Without five genuinely different, comparable variants, there is no design decision to make.

**Independent Test**: Open each of the five variants at Perspective paths `testing/receiveMaterialCards/variant1`…`variant5` on this branch. Confirm that every variant shows the same two cards with the same fields and the same mock values, that the five layouts are visibly different from one another, and that the production `training/receiveMaterial` page is unchanged.

**Acceptance Scenarios**:

1. **Given** this feature branch is running, **When** the reviewer opens each of the five testing variants, **Then** each variant opens successfully and shows a "Receive Material" title, a Back button, Card 1 (order information) and Card 2 (quantities), in that order.
2. **Given** two different variants showing the same mock order, **When** their fields and values are compared, **Then** the field set and every displayed value are identical; only the layout/presentation differs.
3. **Given** all five variants side by side, **When** a reviewer looks for differences, **Then** each variant is distinguishable by its card layout (for example: stacked vs. side-by-side cards, label position relative to value, status presentation, quantity emphasis) without needing a label to tell them apart.
4. **Given** the production application, **When** an operator uses Receive Material as before, **Then** its appearance and behavior are exactly as before this feature — the variants are reachable only as standalone testing views and are not linked from production navigation.

---

### User Story 2 - Read the order identity card (Priority: P1)

As a receiving operator, I want the first card to show me, read-only, the order number, title, material, due date and a clearly colored status, so that I can verify at a glance which order I am receiving against and how urgent it is.

**Why this priority**: Wrong-order receiving is the main risk the header exists to prevent; the identity card is the verification surface.

**Independent Test**: Open any variant with the mock order. Verify all five fields in Card 1, verify the status is shown in its Kanoa status color with legible contrasting text, then substitute edge-case mock values (missing due date, missing title, unknown status) and re-check.

**Acceptance Scenarios**:

1. **Given** the mock order, **When** Card 1 is displayed in any variant, **Then** it shows Order Number, Title, Material, Due Date and Status, each with a caption identifying the field.
2. **Given** the mock order has a status with a Kanoa status color, **When** the Status is displayed, **Then** it appears as a colored element using that status color as its background, with text in a contrasting color that remains legible on it — in both the light and the dark Kanoa theme.
3. **Given** a mock order number or material of exactly 30 characters, **When** Card 1 is displayed, **Then** the full value is readable and does not overlap, clip into, or push out neighbouring fields.
4. **Given** a mock title of exactly 200 characters, **When** Card 1 is displayed, **Then** the full title remains readable (wrapping within the card) without overlapping other fields or causing horizontal scrolling of the page.
5. **Given** a mock order with no due date, **When** Card 1 is displayed, **Then** Due Date shows "Unavailable" (the project's existing wording) and the rest of the card is unaffected.
6. **Given** a mock order with an empty order number, title or material, **When** Card 1 is displayed, **Then** that field shows "—" instead of a blank or broken layout.
7. **Given** a mock order whose status name is present but has no status color, or whose status is entirely missing, **When** Card 1 is displayed, **Then** the status text (or "—" when missing) is shown in a neutral presentation that stays legible in both themes, with no error.

---

### User Story 3 - Read the quantities card (Priority: P1)

As a receiving operator, I want the second card to show me, read-only, the target quantity, the quantity already received (actual), and the quantity still remaining — each with its unit — so that I can see how much of the order is left without doing mental arithmetic.

**Why this priority**: Target vs. already-received vs. remaining is the quantitative core of receiving; the current flat layout does not show remaining at all.

**Independent Test**: Open any variant with the mock order and check the three quantities against the mock values: remaining must equal target minus actual. Then substitute edge-case mock values (fully received order, missing target) and re-check.

**Acceptance Scenarios**:

1. **Given** the mock order, **When** Card 2 is displayed in any variant, **Then** it shows Target Quantity, Actual Quantity and Remaining Quantity, each captioned and each shown together with the order's unit of measure.
2. **Given** mock target and actual quantities, **When** Card 2 is displayed, **Then** Remaining Quantity equals Target Quantity minus Actual Quantity, and is never shown as a negative number.
3. **Given** a mock order that is fully received (actual equals target), **When** Card 2 is displayed, **Then** Remaining Quantity shows zero in the order unit, with no error or broken layout.
4. **Given** a mock order with a missing target quantity, **When** Card 2 is displayed, **Then** the quantity fields show "Unavailable" rather than a blank, zero, or a fabricated remaining value, and the rest of the card remains readable.
5. **Given** any variant, **When** the reviewer tries to interact with Card 1 or Card 2, **Then** every value is display-only text: no field in either card accepts editing, and there is no edit affordance (no inputs, no clickable-to-edit values).

---

### User Story 4 - Use the variants in Kanoa themes and at every screen width (Priority: P2)

As a reviewer or operator using a desktop, tablet or phone, and possibly in the dark Kanoa theme, I want every variant to stay legible and usable, so that the design can be judged fairly in the conditions it will actually be used.

**Why this priority**: The production page must work in both Kanoa themes and across device widths; a proof of concept that only works widened on a desktop would mislead the design decision.

**Independent Test**: Open each variant in the light and dark Kanoa themes at desktop, tablet and phone widths. Verify that all card fields remain readable, cards stack rather than squeeze, and the page never scrolls horizontally.

**Acceptance Scenarios**:

1. **Given** a desktop-width screen, **When** any variant is displayed, **Then** both cards and all their fields are fully visible without page scrolling tricks.
2. **Given** a tablet- or phone-width screen, **When** a variant is displayed, **Then** the cards stack vertically (Card 1 above Card 2) and no field is clipped, overlapped or requires horizontal page scrolling to read.
3. **Given** the dark Kanoa theme, **When** any variant is displayed, **Then** card surfaces, borders, captions, values and the colored status all remain legible, exactly as in the light theme.

### Edge Cases

- **No mock order / variant opened directly**: variants always have their built-in mock order to show; there is no "no order selected" state in this proof of concept.
- **Longest allowed values**: order number and material at 30 characters and title at 200 characters are all exercised by the mock data; layout must absorb them in every variant.
- **Missing values**: no due date → "Unavailable"; empty order number/title/material → "—"; missing status → "—" in neutral presentation; missing target → "Unavailable" quantities.
- **Fully received order**: actual equals target → remaining zero.
- **Back button**: present on every variant for page context. Activating it must not record, change or submit anything (this proof of concept has no receiving action at all); whether it navigates anywhere is not part of this proof of concept.
- **Production isolation**: no variant may alter, link into, or be reachable from the production Receive Material page or the Receiving Orders Schedule.

## Requirements *(mandatory)*

### Functional Requirements

**Proof-of-concept scope and location**

- **FR-001**: The feature MUST be delivered only on the `014-receive-material-order-cards` branch, as a proof of concept for design evaluation. It MUST NOT change the production `training/receiveMaterial` page, the Receiving Orders Schedule, or any receiving behavior, data, or integration.
- **FR-002**: The five variants MUST be created as new views in a new folder under the Kanoa custom project's Perspective views `testing` area (`kanoaCustomCore` ⇒ `views/testing`), so that they are standalone testing views. Inherited resources MUST NOT be duplicated, and vendor-managed `kanoaAPP` resources MUST NOT be modified.
- **FR-003**: Exactly five variants MUST exist. Each variant MUST be openable independently of the others, and all five MUST present the same two cards, the same field set, and the same mock values — differing only in layout/presentation.
- **FR-004**: Each variant MUST show the page title "Receive Material" and a Back button. The variants MUST NOT include receiving controls: no lot operation editor, no truck or tank selectors, no editable quantity entry, and no Confirm action. Activating Back MUST NOT record or change anything.

**Card 1 — order information**

- **FR-005**: Card 1 MUST contain, as captioned read-only fields: Order Number, Title, Material, Due Date, and Status.
- **FR-006**: Order Number MUST be displayed in full for values up to 30 characters; Material MUST be displayed in full for values up to 30 characters; Title MUST remain fully readable (by wrapping inside the card) for values up to 200 characters. At these maximum lengths, no field may overlap another field, be clipped unreadably, or force horizontal scrolling of the page.
- **FR-007**: Due Date MUST be shown in the project's usual date-only format `MM/dd/yyyy`, identical to the Receiving Orders Schedule for the same order. When the (mock) order has no due date, the field MUST show "Unavailable".
- **FR-008**: Status MUST be colored: it MUST be presented as a colored element whose background is the order's Kanoa status color (the same per-status color source the Receiving Orders Schedule uses), with text in a contrasting color that stays legible on that background in both Kanoa themes. When no status color is available for the displayed status, or the status is missing, the status MUST fall back to a neutral, legible presentation ("—" when the status name itself is missing).
- **FR-009**: Empty Order Number, Title or Material values MUST be shown as "—"; no field may render as a blank gap.

**Card 2 — quantities**

- **FR-010**: Card 2 MUST contain, as captioned read-only fields: Target Quantity, Actual Quantity (the quantity already received for the order), and Remaining Quantity.
- **FR-011**: Each quantity MUST be shown together with the order's unit of measure, using the project's usual number formatting (thousands separators, up to three decimal places).
- **FR-012**: Remaining Quantity MUST equal Target Quantity minus Actual Quantity, and MUST never be displayed as a negative number.
- **FR-013**: When the target quantity is missing, the quantity fields MUST show "Unavailable" rather than a blank, a misleading zero, or an invented remaining value.

**Read-only and mock data**

- **FR-014**: Every field in both cards MUST be read-only display text. The variants MUST contain no editable input for any card field and no edit affordance.
- **FR-015**: All variants MUST display mock (sample) data — no variant may load, and nothing in the variants may read or write, live production order data. The mock order MUST be internally consistent (remaining = target − actual) and MUST exercise the boundary values: a 30-character order number, a 200-character title, a 30-character material, a due date, a status with a Kanoa status color, and quantities with a unit. The mock values used MUST be documented so a reviewer can substitute edge-case values (missing due date, missing/unknown status, fully received order, missing target) and re-check the layout without redesigning.
- **FR-016**: The variants MUST NOT perform any write: no receipt, transfer, status change, note change, or ERP/MQTT publication may be triggered from a variant.

**Kanoa style and responsiveness**

- **FR-017**: The cards MUST follow Kanoa style as already established in this project: Kanoa container and font style classes, the native Kanoa card surface treatment (surface background, outline border, rounded corners, inner padding), and theme-aware colors that remain legible in both the light and dark Kanoa themes. No new fonts, brand colors, or one-off styling outside the Kanoa system (other than the order's own Kanoa status color) may be introduced.
- **FR-018**: Every variant MUST remain fully readable at desktop, tablet and phone widths: cards stack vertically when space is insufficient, and all fields and the Back button remain visible and reachable without horizontal scrolling of the page.
- **FR-019**: The feature MUST reuse existing Kanoa style classes and native patterns rather than creating new custom components or methods. The five testing views themselves are throwaway evaluation prototypes explicitly requested for this proof of concept; adopting any of them into production would require a separate feature and the constitution's prior-approval gate (Principle VI), which this spec does not grant.

### Key Entities *(include if feature involves data)*

- **Mock Order**: the built-in sample order shown identically by all five variants. Attributes: order number (up to 30 characters), title (up to 200 characters), material (up to 30 characters), due date (optional), status name, Kanoa status color for that status, target quantity, actual (already-received) quantity, and unit of measure. Remaining quantity is derived: target minus actual, never below zero.
- **Order Card (Card 1)**: read-only presentation of the mock order's identity fields — order number, title, material, due date, colored status.
- **Quantities Card (Card 2)**: read-only presentation of target, actual and remaining quantities with their unit.
- **Variant**: one standalone testing view under `testing/receiveMaterialCards` (Perspective path; filesystem: views/testing/receiveMaterialCards/) showing the title, Back button and both cards with a distinct layout. Five variants exist for comparison; none is wired into production navigation.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Exactly five variants exist under `testing/receiveMaterialCards` (Perspective path; filesystem: views/testing/receiveMaterialCards/) on this branch, each opens successfully, and each shows the title, Back button, Card 1 and Card 2 — 5 of 5 variants verified.
- **SC-002**: In 100% of variants (5 of 5), all eight card values (order number, title, material, due date, status, target, actual, remaining) are present, correctly captioned, and identical to the documented mock order.
- **SC-003**: In 100% of variants, remaining quantity equals target minus actual for the mock order, and no negative remaining value can be produced from the documented edge-case substitutions.
- **SC-004**: All card fields in all variants are read-only: a count of editable inputs within the cards is zero in every variant.
- **SC-005**: With maximum-length mock values (30-character order number and material, 200-character title) substituted, 100% of variants keep every field fully readable with no overlap and no horizontal page scrolling at desktop, tablet and phone widths.
- **SC-006**: The status in every variant is shown in the mock order's Kanoa status color with contrasting, legible text in both the light and the dark Kanoa theme; missing/unknown status mock values render neutrally without errors.
- **SC-007**: The production Receive Material page and Receiving Orders Schedule are byte-identical in behavior and appearance before and after this branch (their files are untouched), and no variant triggers any data write.
- **SC-008**: The proof of concept ends in a recorded design decision: the reviewer names the chosen variant (or rejects all five), giving the follow-up production feature a single unambiguous layout to implement.

## Assumptions

- This is a branch-only design proof of concept. Selecting a winning variant and applying it to the production Receive Material page is a separate, later feature (with its own spec/plan and constitution approval); nothing here authorizes production changes.
- "Actual quantity" in Card 2 means the quantity **already received** for the order (display-only), consistent with the requirement that all card fields are read-only. The editable "Actual Qty" entry on the production page is a different control and is deliberately not part of the variants.
- Material means the order's material (`itemName` in the existing receiving order summary, up to 30 characters). It is displayed in Card 1 even though the production flat rows do not currently show it; the mock order carries it as a sample value.
- The mock order's status color stands in for the Kanoa status color the schedule uses (`statusColor`). In the variants the color comes from the mock data; a future production implementation would take it from the order's configured Kanoa status color.
- Due date format (`MM/dd/yyyy`), the "Unavailable" placeholder for a missing due date/target, and the "—" placeholder for empty text fields follow the conventions already established on the production page (see `specs/006-receive-material-due-date`).
- The five variants differ in layout and presentation only — field set, field names and mock values are identical across variants so the comparison is fair. Page title and Back button are included solely to judge the cards in page context.
- Supported widths and themes follow the existing KanoaMES responsive behavior and the light/dark themes documented in `../kanoa-docs`.
- No "Kagen" repository was available locally (checked this repository, `../kanoa-docs`, and the local project tree); Kanoa style for this spec is therefore identified from the native `kanoaAPP` views/style classes, `../kanoa-docs`, and kanoa.ai. If Kagen guidance surfaces later, it must be reconciled at planning time without overriding native Kanoa patterns or the constitution.

## Dependencies

- Production Receive Material page (`training/receiveMaterial` in `kanoaCustomCore`) as the current-behavior reference — read-only reference; untouched by this feature.
- `specs/006-receive-material-due-date` for the due date value, format and placeholder conventions.
- `specs/013-order-start-strt-review` for the order statuses and access context of the production page (the variants themselves ignore eligibility: they always show the mock order).
- Native KanoaAPP assets as style reference only: `kanoa/container`, `kanoa/font/*` style classes, the native card pattern (`kanoa/mes/templates/display/flxContentCard`), and the schedule's status-color presentation. No vendor resources are modified.
- Project constitution: Principle II (new client-specific views live in `kanoaCustomCore` — here, its `views/testing` area) and Principle VI (Kanoa-first; the five throwaway testing views are the explicitly requested proof of concept recorded in this spec, and production adoption remains subject to the approval gate).
