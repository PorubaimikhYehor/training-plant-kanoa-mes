# Data Model: Receive Material Order Cards (Proof of Concept)

**Feature**: `014-receive-material-order-cards` · **Date**: 2026-12-20 · **Spec**: [spec.md](spec.md) · **Research**: [research.md](research.md)

This proof of concept introduces no persisted data, no database schema, and no API calls. The only "data" is the mock order each variant displays. This document defines that mock order, the canonical mock values every variant must show identically, and the display derivations applied to them.

## Entities

### Mock Order

The built-in sample order held in each variant view's `custom.mockOrder`. It mirrors the field names of the production receiving order summary (`custom.ops.receiving._orderSummary`) plus `statusColor`, which the Receiving Orders Schedule rows already carry.

| Field | Type | Required | Constraints / display rule |
|---|---|---|---|
| `orderNumber` | string | yes (may be empty in edge tests) | Up to 30 characters; displayed in full; empty → "—" |
| `description` (Title) | string | no | Up to 200 characters; wraps fully readable; empty → "—" |
| `material` | string | no | Up to 30 characters (`itemName` in production); displayed in full; empty → "—" |
| `dueDate` | ISO date string (`YYYY-MM-DD`), date, or millis | no | Displayed `MM/dd/yyyy`; null/empty → "Unavailable" |
| `status` | string | no | Displayed as colored chip; missing → "—" neutral |
| `statusColor` | hex color string | no | Chip background; null/empty → neutral chip; foreground is the contrasting color derived from it |
| `targetQty` | number | no | Displayed with `#,##0.###` formatting + unit; missing → quantities show "Unavailable" |
| `actualQty` | number | no | Quantity already received; displayed like target |
| `unitName` | string | no | Appended to every displayed quantity; cock defaults to "kg" when empty |

### Derived: Remaining Quantity

- **Derivation**: `remainingQty = max(targetQty − actualQty, 0)`, computed in the binding — never stored in the mock.
- **Validation**: because it is derived, it cannot contradict target/actual after a reviewer substitutes mock values (spec FR-012). Missing target → "Unavailable", never a number.

### Card 1 — Order Card (read-only presentation)

Presents `orderNumber`, `description`, `material`, `dueDate`, `status` (+ `statusColor`) with captions: **Order Number, Title, Material, Due Date, Status**.

### Card 2 — Quantities Card (read-only presentation)

Presents `targetQty`, `actualQty`, derived `remainingQty`, each suffixed with `unitName`, with captions: **Target Quantity, Actual Quantity, Remaining Quantity**.

### Variant

One standalone Perspective view at `testing/receiveMaterialCards/variantN` (N = 1…5) presenting: page title "Receive Material", the two cards in order (Card 1 first), and an inert Back button. All five variants bind the **same** `custom.mockOrder` values; only layout differs (see research R5 and [contracts/variant-views.md](contracts/variant-views.md)).

Relationships: Variant 1—1 Mock Order (its own identical copy), Variant 1—1 Card 1, Variant 1—1 Card 2. No other relationships exist; nothing is read from or written to any external system.

## Canonical mock values (identical in all five variants)

These are the values every variant must display in its primary state. The 30/200/30 boundary values are deliberate (spec FR-006/FR-015).

| Field | Mock value | Displayed as |
|---|---|---|
| `orderNumber` | `REC-2026-00001-RAW-MATERIAL-01` (exactly 30 chars) | `REC-2026-00001-RAW-MATERIAL-01` |
| `description` | `Receiving of raw polymer material grade A for production order REC-2026. Receiving of raw polymer material grade A for production order REC-2026. Receiving of raw polymer material grade A for producti` (exactly 200 chars — base sentence repeated and truncated to 200) | the full 200-character text, wrapped |
| `material` | `RAW-MATERIAL-POLYMER-GRADE-A01` (exactly 30 chars) | `RAW-MATERIAL-POLYMER-GRADE-A01` |
| `dueDate` | `"2026-12-24"` | `12/24/2026` |
| `status` | `In Progress` | `In Progress` on a `#1976D2` chip with contrasting text |
| `statusColor` | `#1976D2` (stand-in for the order's configured Kanoa status color) | chip background |
| `targetQty` | `12500` | `12,500 kg` |
| `actualQty` | `3750` | `3,750 kg` |
| derived remaining | `12500 − 3750` | `8,750 kg` |
| `unitName` | `kg` | quantity suffix |

## Edge-case substitutions (reviewer-applied, not stored)

A reviewer temporarily edits `custom.mockOrder` in one variant (Designer props editor or the view JSON) to re-check layout; the committed values always remain the canonical ones above.

| Scenario | Substitution | Expected display |
|---|---|---|
| No due date | `dueDate: null` | Due Date → "Unavailable"; nothing else changes |
| Missing status name | `status: null` (and/or `statusColor: null`) | Status → "—" in neutral presentation, no error |
| Status without color | `statusColor: null`, `status: "Scheduled"` | Neutral chip with text "Scheduled", legible in both themes |
| Empty text fields | `orderNumber/description/material: ""` | Each shows "—" |
| Fully received | `actualQty: = targetQty` | Remaining → `0 kg` |
| Over-received mock | `actualQty > targetQty` | Remaining → `0 kg` (never negative) |
| Missing target | `targetQty: null` | Quantity fields → "Unavailable" |

## State transitions

None. The mock order is static display data; no lifecycle, persistence, or mutation exists in this proof of concept.
