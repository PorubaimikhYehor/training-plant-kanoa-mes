# Spec 013 — US4 fail-soft + retry evidence (V5, 2026-12-18)

Broker stopped (`podman stop …mosquitto`, user-approved), then btnConfirm on
fresh ERP order `TST_RCV_013D1` (3011, Scheduled):

```
Start start workOrderId=3011 … status=Scheduled userId=4
STRT start workOrderId=3011 … messageId=ab0b5252-daf5-4274-a7f7-35ce88624ec0
STRT publish raised … pending marker kept for retry
STRT failed …: MQTT broker mosquitto:1883 is unreachable.
Start outcome … transitioned=True accessMode=edit strtStatus=PENDING status=SUCCESS
```

- UI: navigated to Receive Material editable (Status `In Progress`);
  the PENDING warning toast fires pre-navigation (screenshot taken after
  it faded; log line above is the durable evidence).
- SQL: status `In Progress`; ONLY `mqttStrtPending=ab0b5252…|…`, no sent marker.

Broker restored (`podman start`), fresh capture subscribed:

```
10:59:26 STRT retry start pendingStarts=1        (still down: failed=1,
                                                  120s grace not yet elapsed)
11:00:36 STRT retry start pendingStarts=1
11:00:46 Pending STRT unconfirmed after grace period; republishing …
11:00:46 STRT start … messageId=ab0b5252…        (same MessageID)
11:00:48 STRT outcome … status=SUCCESS
11:00:48 STRT retry outcome attempted=1 published=1 skipped=0 failed=0
11:01:48 STRT retry start pendingStarts=0        (no duplicate)
```

- Topic: exactly one STRT for 013D1 with the pending MessageID.
- SQL after: `mqttStrtPending` == `mqttStrtSent` (same MessageID).
