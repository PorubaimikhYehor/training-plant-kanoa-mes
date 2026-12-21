# Static checks (feature 015, 2026-12-21)

- JSON parse: RM view.json + resource.json OK (python3 -m json.tool).
- Jython compile: RECV code.py compiles under container Jython 2.7.4 (compile() check COMPILE OK).
- View scripts: all 27 script/code strings in RM compile under container Jython 2.7.4 (dedent-wrapped), 0 failures.
- Structural assertions: removed containers (flxCntOrder/Title/Target/Schedule/Status/Qty) absent; no mockOrder; no actualQtyKg/numActualQty references; bindings present for order.statusColor, order.materialDescription, custom.receivedQtyKg; floating lblTitle x5 quantity/order/material cards present.
- Scope: git diff limited to training/receiveMaterial/{view,resource}.json + custom/ops/receiving/code.py; kanoaAPP/KANOA_SCRIPTS untouched.
- Gateway restart after edits: no module errors in log (only pre-existing migration/websocket noise).
