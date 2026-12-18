# Contract: Outbound RECEIVECONF / STRT (MES → ERP) — Feature 013

Supersedes the "STRT deferred" notes in spec 011's outbound contract for the start message only.
`COMP` output, topic, and semantics are unchanged (see spec 011 `contracts/receiveconf-outbound.md`).

## Transport

| Property | Value |
|---|---|
| Topic | Same configurable confirmations topic as COMP (default `training-plant/erp/receiving/confirmations`, env `MQTT_TOPIC_CONFIRMATIONS`) |
| Direction | MES publishes (Cirrus Link MQTT Engine), ERP subscribes |
| QoS | 1 (config `MQTT_QOS`), retained=false |
| Payload | UTF-8 XML text, SAP-style `Rowsets` document, same template metadata blocks as COMP |
| Frequency | Exactly once per started ERP order (`RcvngOrderNum` / workOrderId) |
| Trigger | Verified `Scheduled`/`Released` → `In Progress` transition in `custom.ops.receiving.startReceivingOrder`, which calls `custom.erp.mqtt.publishStartOnce(workOrderId)` after reload-verification |
| Loopback | Same confirmations loopback tag as COMP (`[MQTT Engine]ERP/Confirmations/<topic>/Confirmations`); sent marker only after the `MessageID` is observed there |

## Envelope rules

- `MessageType` = `RECEIVECONF`; header-row `Status` = `STRT`.
- Preserve `ReceivingOrderHeader_Columns`, `ReceivingOrderItems_Columns`, `ReceivingOrderText_Columns`
  and `Table` metadata blocks verbatim from the spec 011 template.
- **Zero** `ReceivingOrderItems_Row` elements (header-only). No item quantity/material rows are emitted.
- Header row: `MessageID` = generated UUID (stable across retries, also stored in the pending marker),
  `RcvngOrderNum` = order `workOrderName`, `RcvngOrderType` = `PO`, `DeliveryOrderNum` echoed from
  inbound metadata when present, `ReceivingPoint`/`VendorNum`/`VendorName1`/`VehicleID`/`ShippedFrom` empty
  (identical to COMP's header treatment).

```xml
<?xml version="1.0" encoding="utf-8"?>
<Rowsets>
  <Header>
    <MessageID>{uuid}</MessageID>
    <MessageType>RECEIVECONF</MessageType>
  </Header>
  <ReceivingOrderHeader>
    <ReceivingOrderHeader_Columns><!-- preserved template header columns --></ReceivingOrderHeader_Columns>
    <ReceivingOrderHeader_Row>
      <MessageID>{uuid}</MessageID>
      <Status>STRT</Status>
      <RcvngOrderNum>{workOrderName}</RcvngOrderNum>
      <RcvngOrderType>PO</RcvngOrderType>
      <DeliveryOrderNum>{metadata mqttDeliveryOrderNum or empty}</DeliveryOrderNum>
      <ReceivingPoint />
      <VendorNum />
      <VendorName1 />
      <VehicleID />
      <ShippedFrom />
    </ReceivingOrderHeader_Row>
    <Table>ReceivingOrderHeader</Table>
  </ReceivingOrderHeader>
  <ReceivingOrderItems>
    <ReceivingOrderItems_Columns><!-- preserved verbatim --></ReceivingOrderItems_Columns>
    <Table>ReceivingOrderItems</Table>
  </ReceivingOrderItems>
  <ReceivingOrderText>
    <ReceivingOrderText_Columns><!-- preserved verbatim --></ReceivingOrderText_Columns>
    <Table>ReceivingOrderText</Table>
  </ReceivingOrderText>
</Rowsets>
```

## Eligibility gate (must all hold, else no publish)

1. Source gate identical to `publishCompletionOnce`: skip when a source name is present and ≠ `ERP_MQTT`;
   an absent/NULL source publishes (COMP parity — final decision at the implementation approval gate;
   see data-model/evidence).
2. Post-start status: `In Progress` or `Closed`; or a `mqttStrtPending` marker exists and status is not
   `Scheduled`/`Released` (retry after external status moves).
3. No `mqttStrtSent` marker (→ `ALREADY_SENT` result, no publish).

Non-ERP orders and never-started orders produce **zero** STRT messages. Resume (`In Progress` open) and
review (`Closed` open) never initiate a publish; they may only observe an existing pending marker.

## Once-only guarantee and retry

- Markers: `mqttStrtPending` (= `messageId|epochMillis`) set before publishing and **kept** on publish
  exception or loopback non-confirmation; `mqttStrtSent` set only after loopback observation.
- Pending younger than 120s without loopback hit → wait (no republish), mirroring COMP; older → republish
  with the **same** `MessageID`.
- Retry scan: the existing 60s Gateway timer (`retryPendingConfirmations` extended) additionally scans
  `ERP_MQTT` orders in `In Progress`/`Closed` with pending ∧ ¬sent and calls `publishStartOnce`.
  Separate start/outcome counts are logged (`STRT retry ...`); COMP scan behavior unchanged.
- Fail-soft at start time (FR-005): unconfirmed/error → operator warned, navigation proceeds,
  transition stays; the scan completes delivery later. A `mqttStrtPending` write failure is logged as an
  explicit error with the order id (no silent success).
- `COMP` interaction: none. Markers, builder path (`Status=COMP`, ≥1 lot row), and close-time hook are
  untouched; a closed order may still carry a pending STRT that the scan completes independently.
