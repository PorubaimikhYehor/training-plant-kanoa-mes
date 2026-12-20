# Research: Receive Material Order Cards (Proof of Concept)

**Feature**: `014-receive-material-order-cards` · **Date**: 2026-12-20 · **Spec**: [spec.md](spec.md)

All NEEDS CLARIFICATION items from the spec were resolved with the requester before planning (minimal shell, mocked data, all fields read-only, Material shown). The research below resolves the remaining technical unknowns for the implementation.

## R1 — View location, naming and resource files

- **Decision**: Create `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/variant1` … `variant5`, each a Perspective view folder containing `view.json` and `resource.json` mirroring the shape of the existing `training/receiveMaterial/resource.json` (`scope: G`, `version: 1`, `restricted: false`, `overridable: true`). The initial `files` list contains only `view.json`; if a variant is opened in Ignition Designer during verification, Designer-generated `thumbnail.png` and the updated `files` list from that export are committed as-is.
- **Rationale**: Constitution Principle II requires new client-specific views in `kanoaCustomCore`; the requester specified `perspective ⇒ views ⇒ testing`. Sibling folders `variant1`–`variant5` keep the five designs independently openable at `testing/receiveMaterialCards/variantN` and trivially comparable. Hand-authored views must not claim a thumbnail that does not exist.
- **Alternatives considered**: (a) One shared parameterized view with a layout switch — rejected: a single view cannot simultaneously *show* five different layouts, which is the entire purpose of the proof of concept, and it would need custom layout-switching logic (Principle VI cost) for a throwaway prototype. (b) Views directly under `testing/` (`variant1`…`variant5`) — rejected: anonymous names collide conceptually with the existing `testing/test2` scratch view and give no hint of purpose when browsing the Designer tree.

## R2 — Native Kanoa card anatomy and style classes

- **Decision**: Build every card from a flex container styled with the native Kanoa card treatment copied from `kanoaAPP`'s `kanoa/mes/templates/display/flxContentCard/view.json`: background `--kcSurface`, border `--kcOutline` (1px solid), 12px border radius on all corners, 16px padding. Page root and typography reuse the existing style classes exactly as the production page does: root `kanoa/container kanoa/font/default`, page title `kanoa/font/titleLarge`, captions `kanoa/font/labelMedium` (or `kanoa/font/default` where a variant's design calls for it), values `kanoa/font/bodyMedium`/`bodyLarge`, hero emphasis `kanoa/font/headlineMedium` or `titleLarge`. No new style classes are created; no `kanoaAPP` file is modified.
- **Rationale**: These classes/tokens are the theme-aware Kanoa system already in use on the production page and in native card views; using them guarantees light/dark legibility (FR-017) and zero drift from vendor styling. The style-class JSON files in `kanoaAPP` carry empty base styles because appearance is theme-driven — referencing the classes is sufficient.
- **Alternatives considered**: (a) Inline literal colors/fonts per label — rejected: breaks dark-theme legibility and duplicates the theme system. (b) Embedding the native `flxContentCard` view — rejected: that template is a media/headline/supporting-text marketing-style card with its own params (`data.headline`, image, action); force-fitting order fields into it would distort the design and the variant comparison. The variants reuse its *visual anatomy*, not the component.

## R3 — Status color and contrasting text

- **Decision**: The mock order carries `status` (name) and `statusColor` (hex background), mirroring the order row shape the Receiving Orders Schedule already consumes (`statusColor`, `workOrderStatusName`). Each variant renders Status as a chip label whose style binds `backgroundColor` to the mock `statusColor` and `color` to `system.kanoa.utilities.getContrastingColor(statusColor)` computed in the binding's script transform — the same API and the same chip treatment (small radius, padding/margin) the schedule's `buildElement` transform uses. If `statusColor` is null/empty or the API call fails, the transform falls back to a neutral presentation (surface token colors), and a missing status name renders "—".
- **Rationale**: FR-008 requires the order's Kanoa status color, not a color invented per screen. Computing contrast at bind time is what production does, so the proof of concept demonstrates the real mechanism (including under mock-value substitution in quickstart), instead of hard-coding a foreground that happens to suit one background.
- **Alternatives considered**: (a) Store both background and foreground in the mock — rejected: hides the real derivation and breaks as soon as a reviewer substitutes a different status color. (b) Hard-code a color per status name — rejected: duplicates Kanoa configuration the schedule already owns, and cannot represent unknown statuses.

## R4 — Mock data placement and derivation of Remaining

- **Decision**: Each variant carries the identical mock order as its own `view.custom.mockOrder` object (fields named after the production receiving order summary where applicable: `orderNumber`, `description`→ title, `material`, `dueDate`, `status`, `statusColor`, `targetQty`, `actualQty`, `unitName`). `remainingQty` is **derived in the binding**, never stored: `max(targetQty - actualQty, 0)`. The canonical mock values are documented once in [data-model.md](data-model.md) and are byte-identical in all five views. No binding calls any `system.kanoa.*` read or write API; there is no `onStartup` data load.
- **Rationale**: Self-contained identical mock data makes each variant independently openable (FR-003), keeps comparison fair (same values everywhere), and lets a reviewer substitute edge-case values by editing one visible object. Deriving Remaining at bind time guarantees FR-012 (remaining = target − actual, never negative) even after substitutions, exactly as a production implementation would.
- **Alternatives considered**: (a) A shared embedded/mock view feeding all five — rejected: adds an indirection the Designer tree must navigate and couples variants that must be comparable independently. (b) Storing `remainingQty` in the mock — rejected: can silently contradict target/actual after a reviewer edits them. (c) Loading a live order via the production `getReceivingOrder` — rejected by the requester's clarified decision (mocked data, proof of concept).

## R5 — The five layouts (all built from flex containers and labels only)

- **Decision**: All variants use the same two cards, same captions, same values; they differ only in arrangement/typography:
  - **variant1 — Stacked rows**: Card 1 above Card 2, full width. Inside each card, label-left/value-right rows (label ≈ ⅓ width, right-aligned, echoing the production rows); status chip inline at the right of its row.
  - **variant2 — Side by side**: cards in a wrapping row (Card 1 left, Card 2 right on wide screens; stacked when narrow). Inside each card, label-above-value stacked fields.
  - **variant3 — Hero header**: Card 1 opens with the order number as a large headline, title beneath it, then a row of Material | Due Date | status chip. Card 2 shows Target / Actual / Remaining as three metric columns (caption above a large value), Remaining emphasized.
  - **variant4 — Tiles**: Card 1 uses label-above-value fields with the status chip pinned in the card's top-right corner. Card 2 is three side-by-side quantity tiles with dividers; the Remaining tile is visually emphasized.
  - **variant5 — Compact grid**: Card 1 shows the title full-width first, then Order Number, Material, Due Date and Status in a two-column field grid. Card 2 shows the three quantities in one row of three columns.
  - Every variant: flex `wrap` enabled with basis/grow/shrink so cards and field groups stack on narrow widths; long title wraps (`overflowWrap: break-word`, `whiteSpace: normal` — the precedent set by the production notes label); no fixed 30px row heights that would clip a 200-character title.
- **Rationale**: Five genuinely different arrangements exercise the design space the requester wants to judge (stacked vs. side-by-side, label-left vs. label-above, hero vs. uniform, tiles vs. grid) while remaining buildable from the same two components (flex + label) in every variant — the comparison stays about layout, not about different widgetry.
- **Alternatives considered**: (a) Five variants differing only in colors/spacing — rejected: too similar to judge layout. (b) Variants adding elements beyond the field set (progress bars, icons per field) — rejected for this proof of concept: extra encodings would confound the layout comparison and invite scope growth; a winning layout can gain such elements in the production follow-up.

## R6 — Binding transforms (display formatting), Jython 2.7 session scope

- **Decision**: Formatting lives in inline binding script transforms on the labels (session scope, configuration — not new script modules), following the production page's existing transform patterns:
  - Empty text → "—" (order number, title, material, status).
  - Due date → `MM/dd/yyyy`; null/empty → "Unavailable". Mock stores an ISO date string (`"2026-12-24"`); the transform handles string and date/millis values like the production due-date transform (including its client-timezone handling for date values).
  - Quantities → `system.kanoa.utilities.formatNumber('#,##0.###', value)` + unit suffix; missing target → "Unavailable" for the quantity trio.
  - Remaining → computed from target/actual in the transform's struct input, clamped at 0, formatted as above.
  - Status chip → background/foreground as in R3.
  All transforms are Jython 2.7 compatible (`unicode()`, `basestring`, tab indentation) per constitution Principle III.
- **Rationale**: Display logic already proven on the production page is reused in miniature; no new methods are created (Principle VI), and the mock-substitution checks in quickstart exercise exactly these transforms.
- **Alternatives considered**: (a) Pre-formatted strings stored in the mock (dates/quantities as display text) — rejected: too trivial; it would not demonstrate the production formatting path and would let remaining drift from target−actual. (b) Expression-language bindings only — rejected: insufficient for date/number formatting and contrast computation.

## R7 — Back button behavior

- **Decision**: Every variant shows a Back button with the production styling (`kanoa/button/outlined`, text "Back", in the same actions row position style as production) with **no action script** — deliberately inert in this proof of concept.
- **Rationale**: The spec (FR-004) requires the button for page context and forbids recording anything; it explicitly makes navigation out of scope. An inert button cannot accidentally trigger a write or navigate a reviewer away mid-comparison. The follow-up production feature wires it to the schedule like production does.
- **Alternatives considered**: (a) Navigate to `training/receivingOrdersSchedule` like production — rejected: meaningful in production context, arbitrary for a standalone testing view, and adds an untestable-in-POC behavior. It remains a trivial follow-up if the requester prefers it at review time.

## R8 — Verification approach (constitution Principle V)

- **Decision**: Two layers. (1) Static, runnable anywhere: `python3 -m json.tool` parses every new `view.json`/`resource.json`; a documented inline Python check (see quickstart) asserts cross-variant mock equality, the 30/200/30 boundary lengths, date/quantity consistency, zero editable inputs inside the cards, and that production files are untouched (empty `git status` for `training/receiveMaterial`). (2) Manual Gateway/Designer pass per quickstart: open each variant path, verify fields/values, light+dark themes, desktop/tablet/phone widths, edge-case mock substitutions, and generate thumbnails via Designer if the views are opened there.
- **Rationale**: Principle V requires a verification path with exact commands and expected results; the proof of concept has no automated UI test harness, so the static checks carry everything mechanically checkable and the manual pass covers rendering/theme/width behavior. No data mutations exist, so no idempotency rerun applies.
- **Alternatives considered**: (a) Screenshot-diff automation — rejected: no harness exists in this repo for Perspective rendering, and judging five designs is inherently a human review. (b) A committed checker script under `tools/` — rejected as unnecessary ceremony for a throwaway branch; the quickstart commands are copy-runnable and the branch is disposable.
