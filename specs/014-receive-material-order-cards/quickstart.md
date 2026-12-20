# Quickstart: Receive Material Order Cards (Proof of Concept)

**Feature**: `014-receive-material-order-cards` · **Branch**: `014-receive-material-order-cards` · **Date**: 2026-12-20

Validation guide for the five testing variants. It proves the spec's success criteria end-to-end: static checks runnable from a plain checkout, then a manual Gateway pass for rendering, themes and widths. References: [spec.md](spec.md) (requirements FR-001…FR-019, success criteria SC-001…SC-008), [data-model.md](data-model.md) (canonical mock values), [contracts/variant-views.md](contracts/variant-views.md) (per-variant contract), [research.md](research.md) (decisions R1–R8).

## Prerequisites

- Repository on branch `014-receive-material-order-cards`, implementation present (views under `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/variant1` … `variant5`).
- Static checks: `python3` only.
- Manual pass: the local Docker Compose stack (or any Gateway mounting this repository's `kanoaCustomCore` project) running, so Perspective can open `testing/receiveMaterialCards/variantN`. Ignition Designer access is needed only for the optional thumbnail step and for substituting mock values via the props editor (editing the view JSON works too).

## Step 1 — Static checks (no Gateway needed)

Run from the repository root:

```bash
# 1a. Every new view/resource file parses as JSON
for n in 1 2 3 4 5; do
  d="services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/variant$n"
  python3 -m json.tool "$d/view.json" > /dev/null && echo "variant$n view.json OK"
  python3 -m json.tool "$d/resource.json" > /dev/null && echo "variant$n resource.json OK"
done

# 1b. Structural contract: identical mock, boundary lengths, read-only cards, inert page
python3 - <<'PY'
import json
base = "services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/variant%d/view.json"
mocks = []
for n in range(1, 6):
    d = json.load(open(base % n))
    mocks.append(d["custom"]["mockOrder"])
    assert d["root"]["type"] == "ia.container.flex", n
    def walk(x):
        if isinstance(x, dict):
            t = x.get("type", "")
            yield t
            for v in x.values():
                for r in walk(v):
                    yield r
        elif isinstance(x, list):
            for v in x:
                for r in walk(v):
                    yield r
    types = list(walk(d["root"]))
    inputs = [t for t in types if t.startswith("ia.input.") and t != "ia.input.button"]
    assert not inputs, (n, inputs)          # cards are display-only; only Back is a button
    assert types.count("ia.input.button") == 1, n
m = mocks[0]
assert all(x == m for x in mocks), "mock order differs between variants"
assert len(m["orderNumber"]) == 30, len(m["orderNumber"])
assert len(m["description"]) == 200, len(m["description"])
assert len(m["material"]) == 30, len(m["material"])
assert m["targetQty"] - m["actualQty"] == 8750
assert m["dueDate"] == "2026-12-24" and m["status"] == "In Progress" and m["statusColor"]
print("structural contract OK: 5 variants, identical mock, 30/200/30, remaining 8750, read-only")
PY

# 1c. Production page and schedule untouched
git status --porcelain -- services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receivingOrdersSchedule
# Expected: no output
```

Expected: all five `view.json`/`resource.json` parse; the structural check prints `structural contract OK…`; step 1c prints nothing. (Proves SC-002 mock identity, SC-003 arithmetic inputs, SC-004 zero editable inputs, SC-007 production isolation — static half.)

## Step 2 — Open each variant in Perspective (manual Gateway pass)

With the stack running, open each view path in a Perspective client:

```
testing/receiveMaterialCards/variant1
testing/receiveMaterialCards/variant2
testing/receiveMaterialCards/variant3
testing/receiveMaterialCards/variant4
testing/receiveMaterialCards/variant5
```

For **each** variant verify:

1. Page title "Receive Material", Card 1 then Card 2, Back button present; no lot editor, selectors, quantity entry or Confirm anywhere.
2. Card 1 shows exactly: Order Number `REC-2026-00001-RAW-MATERIAL-01`, the full 200-character Title (wrapped, readable to the last character), Material `RAW-MATERIAL-POLYMER-GRADE-A01`, Due Date `12/24/2026`, Status `In Progress` as a blue chip (`#1976D2` background) with legible contrasting text.
3. Card 2 shows Target Quantity `12,500 kg`, Actual Quantity `3,750 kg`, Remaining Quantity `8,750 kg`.
4. Values match the other four variants character-for-character; the layout is visibly different from the other four (contract table in [contracts/variant-views.md](contracts/variant-views.md)).
5. Clicking any card value does nothing editable; clicking Back records/changes nothing (it is inert by design, research R7).

Expected: all checks pass in all five variants. (Proves SC-001, SC-002, SC-004, SC-006 primary state.)

## Step 3 — Themes and widths (manual)

1. Switch the Kanoa theme to dark (settings icon, top right — see `../kanoa-docs` themes doc) and re-open one variant (repeat for a second variant with a different layout, e.g. variant1 and variant3): card surfaces, borders, captions, values and the status chip all remain legible.
2. Narrow the browser/client to tablet width, then phone width, for each variant: cards/fields stack (variant2's side-by-side cards wrap; variant5's grid collapses), the 200-character title stays fully readable, and the page never needs horizontal scrolling.

Expected: legible in both themes; no clipping, overlap or horizontal scroll at any width, in any variant. (Proves SC-005 widths half, SC-006 both themes.)

## Step 4 — Edge-case mock substitutions (manual)

In **one** variant (plus a spot-check in a second), temporarily change `custom.mockOrder` values (Designer props editor, or edit the view JSON and let the Gateway reload the project), re-check, then restore the canonical values from [data-model.md](data-model.md):

| Substitution | Expected |
|---|---|
| `dueDate: null` | Due Date shows "Unavailable"; rest unchanged |
| `status: null` | Status shows "—" neutrally, no error |
| `statusColor: null`, `status: "Scheduled"` | Neutral chip, text "Scheduled", legible in both themes |
| `orderNumber`/`description`/`material: ""` | Each shows "—" |
| `actualQty` set equal to `targetQty` | Remaining shows `0 kg` |
| `actualQty` greater than `targetQty` | Remaining shows `0 kg` (never negative) |
| `targetQty: null` | Quantity fields show "Unavailable" |

Expected: every substitution renders as listed, with no errors in the Gateway log. (Proves FR-007…FR-013 edge behavior, SC-003, SC-005 long-value half, SC-006 fallbacks.)

## Step 5 — Optional: Designer thumbnails

If a variant is opened in Ignition Designer during the manual pass, save it there so Designer generates `thumbnail.png` and updates `resource.json`'s `files` list; commit that export unchanged. If Designer is not used, the committed `resource.json` (files: `view.json` only) stands as-is. Do not copy another view's thumbnail.

## Step 6 — Record the decision

Note the chosen variant number — or "none of the five" — in the pull request / follow-up spec. Selecting a winner is the proof of concept's deliverable (SC-008); implementing the winner on the production page is a separate feature.

## Success-criteria traceability

| Criterion | Proven by |
|---|---|
| SC-001 five variants open | Step 1a, Step 2 |
| SC-002 eight identical values per variant | Steps 1b, 2 |
| SC-003 remaining = target − actual, never negative | Steps 1b, 2, 4 |
| SC-004 zero editable inputs in cards | Steps 1b, 2 |
| SC-005 max-length values readable, no h-scroll (3 widths) | Steps 2, 3, 4 |
| SC-006 status color + contrast, both themes, neutral fallbacks | Steps 2, 3, 4 |
| SC-007 production untouched, no writes | Steps 1c, 2 (no data controls exist to write with) |
| SC-008 decision recorded | Step 6 |
