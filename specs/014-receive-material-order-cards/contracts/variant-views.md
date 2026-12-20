# Contract: Receive Material Order Card Variants (Proof of Concept)

**Feature**: `014-receive-material-order-cards` · **Date**: 2026-12-20 · **Spec**: [spec.md](../spec.md) · **Data**: [../data-model.md](../data-model.md)

This is a UI contract: it defines exactly what each variant view must expose to a reviewer, so the five designs can be implemented and compared consistently. There are no APIs, endpoints, or external interfaces in this feature.

## Locations

| # | View path (Perspective) | Repository path |
|---|---|---|
| 1 | `testing/receiveMaterialCards/variant1` | `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/variant1/` (`view.json` + `resource.json`) |
| 2 | `…/receiveMaterialCards/variant2` | `…/variant2/` |
| 3 | `…/receiveMaterialCards/variant3` | `…/variant3/` |
| 4 | `…/receiveMaterialCards/variant4` | `…/variant4/` |
| 5 | `…/receiveMaterialCards/variant5` | `…/variant5/` |

No variant is linked from production navigation; each is opened directly by path.

## Per-variant presentation contract

Every variant MUST expose, in this order: page title "Receive Material", Card 1, Card 2, and a Back button. Receiving controls (lot editor, selectors, editable quantity, Confirm) MUST NOT be present.

| # | Layout identity | Card 1 arrangement | Card 2 arrangement |
|---|---|---|---|
| variant1 | Stacked rows | Full-width card; label-left/value-right rows; status chip inline in the Status row | Full-width card below; same label/value rows |
| variant2 | Side by side | Left card (wrapping row); label-above-value fields | Right card; label-above-value fields |
| variant3 | Hero header | Order number as headline, title beneath, then Material \| Due Date \| status chip row | Three metric columns (caption above large value); Remaining emphasized |
| variant4 | Tiles | Label-above-value fields; status chip in the card's top-right corner | Three quantity tiles side by side; Remaining tile emphasized |
| variant5 | Compact grid | Title full-width first; Order Number, Material, Due Date, Status in a two-column grid | Three quantities in one row of three columns |

All variants MUST: use the native Kanoa card surface (research R2), wrap/stack without horizontal page scrolling at desktop/tablet/phone widths, wrap the 200-character title fully readable, and remain legible in light and dark themes.

## Field contract (identical in all five variants)

| Caption | Mock field | Format | Empty/missing display |
|---|---|---|---|
| Order Number | `orderNumber` | verbatim, up to 30 chars | "—" |
| Title | `description` | verbatim, up to 200 chars, wrapping | "—" |
| Material | `material` | verbatim, up to 30 chars | "—" |
| Due Date | `dueDate` | `MM/dd/yyyy` | "Unavailable" |
| Status | `status` + `statusColor` | colored chip: background = `statusColor`, text = contrasting color | "—" neutral (missing name); neutral chip (name without color) |
| Target Quantity | `targetQty` + `unitName` | `#,##0.###` + unit | "Unavailable" |
| Actual Quantity | `actualQty` + `unitName` | `#,##0.###` + unit | "Unavailable" (with missing target) |
| Remaining Quantity | derived `max(targetQty − actualQty, 0)` + `unitName` | `#,##0.###` + unit | "Unavailable" (with missing target) |

Canonical mock values are defined in [../data-model.md](../data-model.md) and MUST be identical in all five views.

## Interaction contract

- **Read-only**: no editable input exists for any card field in any variant; values are display labels only.
- **Back button**: present on every variant, styled `kanoa/button/outlined`, **inert** — activating it records, changes, navigates to-nowhere and submits nothing (spec FR-004; research R7).
- **No writes**: no variant may call any data-mutating API, send a page message that mutates state, or publish ERP/MQTT messages. There is no `onStartup` data load and no Confirm action.

## Equivalence contract (what "same data, different layout" means)

For any two variants opened with the canonical mock: the eight displayed values (Card 1: order number, title, material, due date, status; Card 2: target, actual, remaining) MUST be character-for-character identical, including the rendered date (`12/24/2026`), quantity formatting (`12,500 kg`, `3,750 kg`, `8,750 kg`) and the status chip colors. Layout, caption position, typography scale and card arrangement are the only permitted differences.
