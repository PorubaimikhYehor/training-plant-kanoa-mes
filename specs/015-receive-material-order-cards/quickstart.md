# Quickstart: Receive Material Order Cards on the Production Page

**Feature**: `015-receive-material-order-cards` · **Branch**: `015-receive-material-order-cards` · **Date**: 2026-12-21

Validation guide proving the spec's success criteria: static checks first (no Gateway), then manual Gateway scenarios against disposable orders. References: [spec.md](spec.md), [data-model.md](data-model.md), [contracts/view-interfaces.md](contracts/view-interfaces.md), [research.md](research.md).

## Prerequisites

- Repository on branch `015-receive-material-order-cards`.
- Manual pass: local stack running (`podman compose up -d db mosquitto kanoa`, or Docker equivalent per README). If Perspective project fetches fail with HTTP 500 / OOM, apply the documented container-only heap bump (`wrapper.java.maxmemory=4096` in the container's `ignition.conf`, then Gateway restart — ask the user first, per repo convention).
- Disposable test orders only (ERP `Scheduled` via `tools/create-receiving-order.sh`, local orders via schedule/DB status adjustment of disposable copies — never seed orders), as in spec 013 evidence practice.

## Step 1 — Static checks (no Gateway)

From the repo root, with `RM`/`RECV`/`LOE` abbreviations expanded:

```bash
RM=services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json
LOE=services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/components/lotOperationEditor/view.json
RECV=services/ignition/projects/kanoaCustomCore/ignition/script-python/custom/ops/receiving/code.py

# 1a. JSON validity of edited view + sibling resource
python3 -m json.tool "$RM" >/dev/null && python3 -m json.tool "$(dirname "$RM")/resource.json" >/dev/null && echo "RM JSON OK"

# 1b. Structural contract
python3 - <<'PY'
import json
rm = json.load(open("services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receiveMaterial/view.json"))
s = json.dumps(rm)
# removed duplicates gone
for gone in ["numActualQty", "flxCntQty", "lblOrderNumberLabel", "lblTitleLabel", "lblTargetLabel",
             "lblScheduleLabel", "lblStatusLabel", "actualQtyKg"]:
    assert gone not in s, gone
# cards present with floating titles
for title in ["Order", "Material", "Target Quantity", "Actual Quantity", "Remaining Quantity"]:
    assert f'"text": "{title}"' in s, title
assert s.count('"name": "lblTitle"') >= 5
# live bindings, no mock
assert "mockOrder" not in s
assert "order.statusColor" in s and "order.materialDescription" in s and "receivedQtyKg" in s
print("structural contract OK")
PY

# 1c. Scope guard: only RM view/resource + RECV module changed under projects; no kanoaAPP/KANOA_SCRIPTS
git diff --stat -- services/ignition/projects/
git diff --name-only -- services/ignition/projects/kanoaAPP services/ignition/projects/KANOA_SCRIPTS
# Expected: second command prints nothing; first lists only receiveMaterial + receiving/code.py (+ resource.json)
```

Jython-compile `RECV` in the Gateway container (Jython 2.7, not CPython) and confirm the module loads with no errors in the Gateway log after a project scan/restart.

## Step 2 — Cards correct at load (V1)

Open a disposable `In Progress` order (started via schedule Confirm per spec 013) that already has received lots. Verify:

1. Order card: bold order number (no caption), full title (no caption), Due Date and coloured status chip on the bottom line; chip colour equals the schedule's colour for that status.
2. Material card on the same line: bold material name (no caption), material description (no caption) — description is the material's, independent of a present order title.
3. Quantity cards: Target = order target; Actual = sum of the order's output lot quantities shown in Output Lots; Remaining = max(Target − Actual, 0); values centered, titles floating like Order/Material.
4. No Order # / Title / Target Qty / Due Date / Status flat rows and no Actual Qty input anywhere on the page.

Expected: all match the order and Output Lots table exactly. Cross-check the same order on the Receiving Orders Schedule (unchanged page): status colour matches.

## Step 3 — Recalculation on lot create / update / remove (V2–V4)

Continuing with the same disposable order, without reloading the page:

- **V2 create**: add an output lot of known quantity → Actual increases by it, Remaining decreases equally.
- **V3 update**: edit that lot's quantity → Actual changes by the delta only.
- **V4 remove**: delete the lot → Actual/Remaining return to the V3-start values.

Record the three card values at each step plus the lot list; each step must satisfy Actual = Σ lot quantities and Remaining = max(Target − Actual, 0).

## Step 4 — Edge cases (V5–V7)

- **V5 boundaries**: order with no lots → Actual `0`, Remaining = Target. Lots summing to exactly target → Remaining `0`. (Disposable order with lot quantities adjusted via the editor.)
- **V6 over-target**: temporarily make lot quantities exceed target → Remaining stays `0`, never negative. Restore afterwards.
- **V7 review mode**: open a disposable `Closed` order with lots → same cards read-only with final values; Confirm absent; lot/tank edits disabled (spec 013 regression).

## Step 5 — Confirm flow regression (V8)

On a disposable in-progress order with lots: select tank, Confirm. Verify transfer + close exactly as before, exactly one `RECEIVECONF`/`COMP` for an ERP order and none for a local order (reuse spec 011/013 subscription practice), and that the schedule still opens the order consistently. Also verify light/dark themes and tablet/phone widths: cards wrap (Order+Material stack), no horizontal scrolling, titles readable (quickstart Step 3 of spec 014 pattern).

Expected: no behavioral delta from pre-feature flow apart from the header/cards presentation and the removed fields.

## Success-criteria traceability

| Criterion | Proven by |
|---|---|
| SC-001 card values correct/readable | Step 1b, V1 |
| SC-002 recalculation on create/update/remove | V2–V4 |
| SC-003 six fields absent | Step 1b, V1 item 4 |
| SC-004 Confirm + review unchanged | V7, V8 |
| SC-005 status colour matches system | V1 cross-check vs schedule, V7 fallback sanity |
