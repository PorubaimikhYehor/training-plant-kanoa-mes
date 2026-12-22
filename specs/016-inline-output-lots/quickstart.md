# Quickstart: Inline Output Lots on Receive Material

**Feature**: `016-inline-output-lots` · **Date**: 2026-12-22

Validation guide proving the spec's success criteria: static checks first (no Gateway), then manual Gateway scenarios against disposable orders. References: [spec.md](spec.md) (Testing section is normative; this file is the executable scenario list and MUST be kept in sync with it), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/view-interfaces.md](contracts/view-interfaces.md).

## Prerequisites

- Local stack running (`podman compose up -d db mosquitto kanoa`, or Docker equivalent per README).
- Disposable test orders only (never seed orders): ERP `Scheduled` via `tools/create-receiving-order.sh`, local orders via schedule/DB status adjustment of disposable copies — as in spec 013/015 evidence practice.
- One disposable order with lots from an earlier visit (create lots, leave the page, reopen) for V5–V6; one disposable `Closed` order with lots for V10.
- Record every lot number created/edited/deleted during the run in the evidence files (see "Evidence" in spec.md).

## Step 1 — Static checks (no Gateway)

From the repo root:

```bash
VIEWS=services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views
RM=$VIEWS/training/receiveMaterial/view.json
OLE=$VIEWS/components/outputLotEventEditor/view.json

# 1a. JSON validity of the touched views
python3 -m json.tool "$RM" >/dev/null && python3 -m json.tool "$OLE" >/dev/null && echo "JSON OK"

# 1b. Structural contract
python3 - <<'PY'
import json, pathlib
rm = json.load(open("services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json"))
s = json.dumps(rm)
# Output Lots is now inline on the page; the embedded editor is gone from it
assert '"name": "flxOutputLots"' in s
assert "components/lotOperationEditor" not in s
# exactly one live handler answers a lot save (no double-processing possible)
assert s.count('"messageType": "sendOutputLotEvent"') == 1
# the lot editor popup is still present
assert pathlib.Path("services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/outputLotEventEditor/view.json").exists()
# the removed embedded editor view is absent
assert not pathlib.Path("services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor").exists()
print("structural contract OK")
PY

# 1c. Scope guard: nothing under vendor-managed/shared projects changed
git diff --name-only -- services/ignition/projects/kanoaAPP services/ignition/projects/KANOA_SCRIPTS
# Expected: no output
grep -rn '"path": "components/lotOperationEditor"' services/ignition/projects/kanoaCustomCore --include="view.json" || echo "no references to removed editor"
# Expected: no references printed (historical spec documents may still mention it)
```

Then confirm the Gateway loads the project after a scan/restart with no view errors in the log (a page still referencing a removed view would fail here).

## Step 2 — Page structure and earlier lots on open (V1)

Open Receive Material (via the schedule, spec 013 entry) for the disposable order that already has lots from an earlier visit. Verify:

1. Output Lots is shown with columns Lot #, Item, Qty, UOM, Lot State, Location, Time — and **no** operation selector, Input Lots section, or editor Save/Clear/Close buttons anywhere on the page.
2. All lots received for the order in earlier visits are listed immediately, newest first.
3. Order/Material cards, quantity cards, Destination Tank selector and Back button are present and unchanged (spec 015).

Expected: FR-001, FR-002 (US1-1, US2-1). Record the lot list shown.

## Step 3 — Create a lot (V2)

Without reloading the page, select **+** in Output Lots. Verify:

1. The lot editor opens with the order's item and unit preselected, an RCV lot number preview, and the order number filled; changing the item away and back works, and the defaults can be cleared.
2. Enter a quantity and a location, Save. The editor closes, exactly one new row appears in Output Lots with the chosen values, and no page reload was needed.
3. Note the time from **+** to the lot being visible (target: under 1 minute, SC-001).

Expected: FR-003, FR-004 (US1-2/3).

## Step 4 — Failed save and double-click (V3)

1. Open **+** again and attempt a save that must fail (e.g. clear the location/item so Save is blocked by the editor, or use a quantity the backend rejects). Verify the editor stays open with the entered values and shows the reason.
2. Correct the entry and Save twice in quick succession (double-click). Verify only one lot is recorded (check the table and, if in doubt, the order's lot history).

Expected: FR-005; SC-002 (zero duplicates). Note: a serial number consumed by a failed attempt may be skipped — record lot numbers to prove no duplicate exists.

## Step 5 — Edit current-visit lot (V4) and earlier lot (V5)

- **V4**: select the lot created in V2/V3, edit its quantity, save. Verify the row updates in place and no second row appears.
- **V5**: select a lot from an earlier visit (Step 2 list), edit its quantity, save. Verify:
  - the same lot number is updated, and its receipt time and location are unchanged;
  - it does not appear again as a new/current-visit lot;
  - attempting to change its item or unit is refused with a clear message and the lot is unchanged.

Expected: FR-006 (US2-2/3); SC-003.

## Step 6 — Several lots in one visit (V6)

Add two more lots in this visit. Verify all lots of this visit are grouped/recorded exactly as before the move, earlier lots are unmoved and unduplicated, and plenty of rows past a page-size boundary still render with the pager as today.

Expected: FR-006 (US2-5).

## Step 7 — Delete (V7)

1. With no row selected, verify edit/delete are unavailable; use clear-selection and verify nothing is deleted.
2. Delete one current-visit lot → row disappears, totals update (Step 8).
3. Delete lots until the table is empty → Actual returns to 0 and Confirm hides (provided no tank flow is mid-confirm).

Expected: FR-007 (US2-4) and the delete/clear-selection edge cases.

## Step 8 — Quantity recalculation (V8)

At every mutation in Steps 3–7, record Target / Actual / Remaining from the quantity cards and the Output Lots quantities. Verify after each step: Actual = Σ lot quantities, Remaining = max(Target − Actual, 0), without reloading the page. (Recreate one lot if V7 emptied the order, so later steps have a lot.)

Expected: FR-009 (US3-3); SC-004.

## Step 9 — Permissions (V9)

Sign in (or simulate) as a user without lot create/edit capability, open the same order. Verify **+**/edit/delete are unavailable while the lots remain readable. Restore the privileged user afterwards.

Expected: FR-008 (US3-2).

## Step 10 — Review mode (V10) and fully received (V11)

- **V10**: open the disposable `Closed` order. Verify lots are visible/readable, **+**/edit/delete are disabled-but-visible, the tank selector is disabled, and Confirm is absent. Try **+** anyway (keyboard/script-level attempts are out of scope for manual QA; the UI guard is the check).
- **V11**: on a disposable in-progress order, bring received quantity to exactly target (via lot quantities). Verify the existing fully-received blocking message/behaviour appears as today and no further lot can be recorded. The over-target boundary (Remaining never negative) is covered by V8 observations.

Expected: FR-008 (US3-1); SC-005; edge cases.

## Step 11 — Confirm regression (V12)

On a disposable in-progress order with lots: verify Confirm is hidden without a tank, appears once a Destination Tank is selected, and confirming transfers the lots and closes the order exactly as before (reuse spec 008/011/013 evidence practice: exactly one completion notification for an ERP order, none for a local order). Reopen the schedule and verify the order shows Closed consistently.

Expected: FR-010 (US3-4).

## Step 12 — Removal regression (V13)

1. Confirm from the running project that `components/lotOperationEditor` no longer exists/is not loaded (`kanoaCustomCore` view list), and Receive Material still opens (Steps 2–11 already prove the page works without it).
2. Smoke-check unchanged neighbours: Receiving Orders Schedule opens and starts/orders behave as today; Pending Transfers opens; a vendor lot screen (unchanged project) still opens.
3. Re-run the prior-spec regression scenarios mapped in spec.md Testing §3 (005 defaults/handshake spot-checks, 007 earlier-lots V1/V2, 008 confirm visibility, 010 **+** prefill vs. edit-no-prefill, 013 edit/review, 015 cards) — Steps 2–11 cover these inline; run any remainder from those quickstarts directly.

Expected: FR-011, FR-012; SC-006.

## Evidence

Record per spec.md "Evidence": one file per user story under `specs/016-inline-output-lots/evidence/`, with order/lot identifiers, card values before/after each mutation, pass/fail per V-scenario, the Step 1 static-check output, and Gateway log excerpts for any failure. The feature is not done until all V1–V13 pass or failures are documented with root cause (Constitution Principle V).

## Success-criteria traceability

| Criterion | Proven by |
|---|---|
| SC-001 create < 1 min, appears once | V2 |
| SC-002 zero duplicates (retry/double-click/edit/delete) | V3, V4, V7 |
| SC-003 earlier lots listed; edit-in-place preserves event/time/location | V1, V5 |
| SC-004 Actual/Remaining always match table | V8 (observed across V2–V7) |
| SC-005 review mode: zero mutations, lots readable | V10 |
| SC-006 prior-spec regressions pass; other screens unchanged | V12, V13 + Step 12.3 |
