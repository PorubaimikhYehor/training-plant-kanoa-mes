# Spec 013 — Blocked statuses & regression sweep (V6/V8, 2026-12-18)

## V6 blocked cases

- **Hold**: btnConfirm on fresh `TST_RCV_013E1` (3012, Hold) →
  `Start blocked … status=Hold` (WARN log), NOT_ELIGIBLE result, operator
  stays on schedule (error toast path), SQL status still `Hold`,
  0 STRT markers, no topic message. (Screenshot `drive-V6-5-after-confirm.png`.)
- **No selection**: unchanged existing guard in the rewritten btnConfirm
  script (warning toast + stay); code-reviewed, not separately driven.
- **Missing/deleted order**: `_getOrder` → NOT_ELIGIBLE path in both
  `startReceivingOrder` and `getReceivingOrder`; code-reviewed (deleting a
  test order mid-flow not driven).
- **Closed → In Progress resurrection**: impossible by construction —
  `startReceivingOrder` Closed branch performs no write; verified in V4
  (status remained Closed, markers unchanged apart from pre-existing STRT
  markers on that order: none — 1013 has no mqttStrt* markers).
- **Double-click / second starter**: proven live at 10:19 UTC on 3009
  (transition + immediate resume, one STRT) and again via resume checks;
  the per-order lock in `startReceivingOrder` serializes concurrent clicks.
  A true two-browser simultaneous race was not driven; the lock + canonical
  recheck make the outcome identical to the sequential double-invoke proven.

## V8 regression

- Schedule loading/filtering exercised throughout (Show Active on/off,
  Today date preset, Get Data): rows, statuses, due dates render as before.
- Due-date header (spec 006): correct on RM in edit and review.
- Received-lots display (spec 007): V4 review table; V3 lots listed after receive.
- Item prefill (spec 010): OLE popup Item prefilled from the order in both modes.
- Receive → tank transfer → close → single COMP (V3, us2-resume.md).
- `git diff` scope: no `training/pendingTransfers`, no COMP code paths changed
  except the byte-identical builder generalization (fixture-verified);
  COMP/Cirrus log lines unchanged in shape.
- No secrets in saved evidence/log excerpts (credentials were read
  programmatically from `ignition-kanoa-qa/.env`; values never printed).
