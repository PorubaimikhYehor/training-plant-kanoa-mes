# Spec 013 — US3 Closed review evidence (2026-12-18)

Order `YP-RCV-000001` (1013, Closed, 12 lot events; dueDate moved to
2026-12-18 on this disposable test order so the schedule's Today/unchecked-
Show-Active filter shows it — provisioning note only, no app change).

Gateway log (btnConfirm, authenticated admin session):

```
Start start workOrderId=1013 orderNumber=YP-RCV-000001 status=Closed userId=4
Start outcome … transitioned=False accessMode=review strtStatus=NONE status=SUCCESS
```

Review screen (screenshot `drive-V4-5-after-confirm.png`):

- Header shows `Status Closed`, Due Date 12/18/2026.
- Received lots visible (RCV-LOT-00014…17 rows with qty/UOM/location/time).
- **Confirm button not shown** (DOM probe `confirmVisible: 0`).
- Actual Qty input `disabled=true` (shows received qty 4).
- Output `+` button `disabled=true`
  (`ia_button--primary--disabled` class) in the post-fix runs; coordinate
  click at its location opened **no** popup (`popup opened: false`, ×2 runs).

## Race found and fixed during verification

Two of five initial review runs intermittently left the lot editor enabled:
the LOE `params.readOnly` value depended on embedded-view mount timing
relative to Receive Material `onStartup` setting `custom.readOnly`.
Hardening applied before final verification:

1. LOE now derives read-only canonically **inside the editor**
   (`custom.readOnly` binding on `view.params.workOrderId` →
   `custom.ops.receiving.getReceivingOrder` → `accessMode == 'review'`;
   failure/no-access ⇒ read-only; no workOrderId ⇒ editable, preserving
   standalone/vendor use). All LOE enabled bindings and script guards now
   key off `custom.readOnly` (9 bindings, 3 struct extensions, 14 guards).
2. Receive Material hides the embedded editor until `custom.loading` clears
   (post-startup), avoiding a first-render editable flash.

Post-fix: two consecutive V4PLUS runs show `+ disabled=true` and no popup;
edit-mode resume (3008) still shows the editor enabled. Backend writes
remain rejected for Closed regardless (`receiveOrder`/`confirmOrderReceipt`
eligibility unchanged — research R4).

Direct-access tamper case (forged params claiming edit): covered by
construction — `onStartup` always re-derives mode via `getReceivingOrder`
(canonical `Closed` ⇒ review) and the LOE derivation above; not separately
driven in the browser because Perspective deep-linking to the view is not a
configured page route in this project.
