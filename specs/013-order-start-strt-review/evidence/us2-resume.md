# Spec 013 — US2 resume + V3 close regression evidence (2026-12-18)

Authenticated Perspective session (admin, userId=4) via Playwright
(`ignition-kanoa-qa/.spec013-drive.mjs`, credentials from
`ignition-kanoa-qa/.env`, never logged):

- **Resume**: btnConfirm on In Progress `TST_RCV_013A1` (3008) →
  `Start outcome … transitioned=False accessMode=edit strtStatus=NONE`
  (Gateway log 10:55:55 UTC). Receive Material reopened editable
  (Output Lots `+`, Destination Tank, Actual Qty all enabled; screenshot
  `drive-V1-5-after-confirm.png` in the session log). No status write,
  no new STRT (topic unchanged).
- **Receive + close (V3)**: on `TST_RCV_013B1` (3009), three lots received
  through the lot editor popup (RCV-LOT-00019…; lot events 30012–30014),
  tank TK101 selected in the Destination Tank tree, Confirm clicked:
  - `Confirm start workOrderId=3009 tankAssetId=4 lots=3`
  - 3× `Confirm transfer … status=SUCCESS` (TRUCK01 → TK101)
  - `COMP start … lots=[3006, 3007, 3008]` → `COMP outcome … status=SUCCESS`
  - `Confirm outcome … moved=3 alreadyInTank=0 status=SUCCESS`
  - SQL after: status `Closed`; markers include `mqttCompSent` (+ STRT markers).
  - MQTT capture: exactly one `COMP` RECEIVECONF, 3 item rows,
    `GoodsReceivedQty=1.0` per lot (non-cumulative).
  - Item prefill (spec 010) intact: editor popup Item showed the order item
    (`…R100SUG1000`) prefilled in both modes.
