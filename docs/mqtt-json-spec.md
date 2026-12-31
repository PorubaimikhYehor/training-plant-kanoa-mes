# MQTT JSON Specification — ERP Receiving (Training Plant)

Status: specification only. This document changes no source code or configuration.
Scope decision (approved in brainstorming): **parallel versioned JSON topics**;
MQTT target state is canonical JSON per the project `uns-iso-openapi` skill,
Ignition/MES consumes and publishes JSON via Cirrus MQTT Engine, and the ERP
remains on XML behind a translator that is **out of scope** for this
specification. The translator is only referenced where the JSON contract must
be defined so a future translator can implement it.

Model decision (approved, superseding the earlier B2MML-object profile): the
JSON payloads are the skill's canonical **`receiving_order`** (inbound) and
**`work_performance`** (outbound) models with the required metadata envelope
(§2). Legacy XML values are mapped *into* the canonical fields (§3); B2MML
remains the translator-side reference only (§5). Fields the code never uses
are hidden in v1 and reserved for extension (§3.4).

Rules applied throughout: everything is based on this repository; existing
field meanings are preserved; no passwords, tokens, or connection strings
appear in this document.

Reference-verification method: each compliance claim cites its source.
Claims that could only be checked in paid full text, or in previews that could
not be retrieved, are marked **not verified**. Section 5.4 lists every source
and what was actually checked.

---

## 1. Current state

### 1.1 Message inventory (XML today)

All ERP MQTT traffic is one business flow — receiving orders — implemented in
`services/ignition/projects/kanoaCustomCore/ignition/script-python/custom/erp/mqtt/code.py`
(transport: Cirrus Link MQTT Engine only, raw-payload tags).

| Message | Topic (env / default) | Publisher → subscriber | Built / parsed where | QoS / retain |
|---|---|---|---|---|
| `RECEIVESCHED` inbound order | `MQTT_TOPIC_ORDERS` / `training-plant/erp/receiving/orders` (`code.py:206`, `docker-compose.yaml:114`, `.env.example:29`) | ERP (**unknown** identity; no ERP code in repo) → MES. Local stand-in publisher: `tools/create-receiving-order.sh:69`. Subscriber path: Cirrus namespace `ERP Receiving Orders` (exported config `.../custom-namespace/ERP Receiving Orders/config.json:4-10`; runtime-applied `code.py:265-273`) → tag-change hook `ignition/tag-change/ERP Receiving Orders/onTagChange.py:1-3` → `handleInboundOrder` (`code.py:881`) | Template `specs/011-mqtt-erp-receiving/contracts/receivesched-template.xml`; parsed by `parseReceivesched` (`code.py:435-466`) using `xml.dom.minidom` (`code.py:449`) | Subscribe QoS 1. Retain **unknown** (publisher-side; test tool sets none) |
| `RECEIVECONF` / `COMP` outbound completion | `MQTT_TOPIC_CONFIRMATIONS` / `training-plant/erp/receiving/confirmations` (`code.py:207`) | MES → ERP (**unknown** system). Built by `buildCompPayload` (`code.py:1187-1228`); published by `publishToTopic` (`code.py:812-832`, Cirrus publish call :830). Trigger: close hook `custom/ops/receiving/code.py:1277` → `publishCompletionOnce` (`code.py:1354`) | One `ReceivingOrderItems_Row` per received lot (`collectReceivedLots` `code.py:1043-1097`); at-most-once via `mqttCompPending`/`mqttCompSent` order metadata | Publish QoS = `MQTT_QOS` default 1 (`code.py:205`); retained `False` (`code.py:1416`) |
| `RECEIVECONF` / `STRT` outbound start | Same confirmations topic | MES → ERP. Built header-only by `buildStrtPayload` (`code.py:1231-1253`, zero item rows). Trigger: verified start transition `custom/ops/receiving/code.py:487` → `publishStartOnce` (`code.py:1444`) | Same envelope as COMP with header `Status=STRT` (`buildReceiveconf` `code.py:1116-1184`) | QoS 1; retained `False` (`code.py:1512`) |
| Dead-letter (rejected inbound) | `MQTT_TOPIC_DLQ` / `training-plant/erp/receiving/dlq` (`code.py:208`) | MES → **unknown** consumer (no subscriber in repo). `publishToDlq` (`code.py:851-878`) | Already JSON: `{errorReason, orderNumber, rawPayload}` (`code.py:869-873`); `rawPayload` carries the raw XML string | QoS 1; retained `False` (`code.py:874`) |
| Confirmations loopback | Same confirmations topic | MES → MES (self-verification before sent-markers are set). Namespace `ERP Receiving Confirmations` (`.../custom-namespace/ERP Receiving Confirmations/config.json:4-10`, `code.py:275-283`); `_waitForLoopback` searches the raw payload for `MessageID` (`code.py:1327-1351`) | — | Subscribe QoS 1 |
| Retry scan (not a message) | — | MES Gateway timer 60 s (`ignition/timer/ERP MQTT Confirmations Retry/handleTimerEvent.py:1-2`) → `retryPendingConfirmations` (`code.py:1542-1614`) | Republishes pending COMP/STRT with the same `MessageID` after a grace period | — |

Contracts: `specs/011-mqtt-erp-receiving/contracts/{mqtt-transport,receivesched-inbound,receiveconf-outbound}.md`,
`specs/013-order-start-strt-review/contracts/receiveconf-strt-outbound.md`, summary in `README.md:222-328`.

### 1.2 XML structure today

Envelope (`receivesched-template.xml:2-6`; builder `code.py:1136-1141`):
`<Rowsets><Header><MessageID/><MessageType/>`, then three sections, each with a
`*_Columns` metadata block, row element(s) and a `<Table>` name element:
`ReceivingOrderHeader`, `ReceivingOrderItems`, `ReceivingOrderText`.

- Header row, 10 tags (`code.py:79-82`): `MessageID, Status, RcvngOrderNum,
  RcvngOrderType, DeliveryOrderNum, ReceivingPoint, VendorNum, VendorName1,
  VehicleID, ShippedFrom`. Only the first header row is read (`code.py:463`).
- Item row, 32 tags (`code.py:84-94`): `MessageID, DeliveryOrderNum,
  DeliveryOrderItem, RcvngOrderNum, RcvngOrderItemNum,
  ActualDeliveredSalesQuantity, SalesUOM, SAPMaterialNum,
  PurchaseOrderMaterialDescription, Plant, StorageLocation, SAPBatchID,
  TransportationGroup, ManufacturingDate, ShelfLifeExpiryDate,
  RequestedDeliveryDate, RequestedDeliveryDateTime, Inco1, Inco2,
  ShippingCondition, FreightOrder, FreightOrderItem, ScheduleAppointment,
  CarrierId, CarrierName, MeansOfTransport, ItemDeliveryDate, ModeOfTransport,
  ItemStatus, GoodsReceivedQty, ReturnItem, DeliveryComplete`.
  `<ReceivingOrderItems_Row>` repeats: inbound only the first row is processed
  (warning logged for extras, `code.py:511-512`); outbound COMP emits one row
  per lot, STRT emits zero.
- `ReceivingOrderText`: 8 columns defined (`receivesched-template.xml:107-116`,
  including a trailing space in `Name="RcvngOrderItemNum "` at :110). The
  parser ignores this section; the builder emits only its columns + `<Table>`,
  never rows (`code.py:1176-1179`). No text row exists in any repo fixture.
- Attributes occur only on `<Column>` metadata (`Description, MaxRange,
  MinRange, Name, SQLDataType, SourceColumn`; `receivesched-template.xml:9`
  pattern), every column carrying `SQLDataType="1"` (meaning **unknown** —
  undocumented in the repo). Row values are element text only. There are **no
  namespaces** (`xmlns`) in the MQTT XML; parsing matches plain tag names
  (`code.py:453-456`).
- Column metadata names differ from row tag names for five item fields
  (row names are authoritative, `specs/011-.../contracts/receivesched-inbound.md:72`):
  `TotalQuantity`→`ActualDeliveredSalesQuantity`, `UOM`→`SalesUOM`,
  `SAPMaterialNum`→`SAPMaterialNum`,
  `SAPMaterialDescription`→`PurchaseOrderMaterialDescription`,
  `SAPStorageLocation`→`StorageLocation`.
- Validation today (`validateReceivesched` `code.py:497-554`): header
  `Status=CRT` (:518-520); `RcvngOrderNum` from header or item (:523-525);
  first item row requires `SAPMaterialNum`, `PurchaseOrderMaterialDescription`,
  `ActualDeliveredSalesQuantity` (numeric > 0, :533-538), `SalesUOM`,
  `RequestedDeliveryDateTime` (:527-531, parsed at :469-494),
  `RcvngOrderItemNum`, `DeliveryOrderItem`. Only `DeliveryOrderNum` of the
  remaining fields is persisted (order metadata, `code.py:551,765-784`); the
  rest are parsed and ignored.
- Outbound COMP values (`buildCompPayload` `code.py:1213-1226`):
  `DeliveryOrderNum/Item`, `RcvngOrderNum`, `RcvngOrderItemNum` echoed from
  metadata; `SAPMaterialNum`, `PurchaseOrderMaterialDescription`, `SalesUOM`
  from the Kanoa item/lot; `ActualDeliveredSalesQuantity` deliberately empty;
  `GoodsReceivedQty` = that lot's own quantity; `DeliveryComplete='1'`; all
  other item tags emitted empty (`_rowXml` `code.py:1100-1113` emits every
  `ITEM_ROW_TAGS` entry). STRT header empties `ReceivingPoint/Vendor* /
  VehicleID/ShippedFrom` (`code.py:1150-1154`).
- Types today: everything is text. `<X/>`, `<X></X>` and whitespace all read
  as `''` (`code.py:397-415`, `364-376`). Quantities become `float` only in
  validation; dates arrive as `20200814`, `2020-08-14T11:33:31`, `20270120`
  (`receivesched-template.xml:85-86,97`); accepted datetime patterns are
  `yyyy-MM-dd'T'HH:mm:ss.SSS`, `yyyy-MM-dd'T'HH:mm:ss`, `yyyy-MM-dd`, `yyyyMMdd`
  (`code.py:486`).

### 1.3 What is not in this repo (searched, not assumed)

- No XSD anywhere (`**/*.xsd` is empty), no `.csproj`/`app.config`-style XML,
  no SQL `FOR XML`. The only XML files are the inbound template and two
  evidence fixtures in `specs/013-order-start-strt-review/evidence/`
  (`strt-fixture.xml`, `comp-before.xml`) — all MQTT-related. The only other
  `minidom` use is vendor SVG icon parsing (`kanoaAPP/.../iconPicker/view.json:310`),
  unrelated and untouched.
- **No MQTT messages exist for material master data, production orders (as
  ERP messages), or shipping orders.** Receiving orders are stored internally
  as Kanoa production orders (mode `Production`, source `ERP_MQTT`,
  `code.py:590-615,655-667`) — an internal mapping, not separate message
  types. Items are auto-created inbound (`code.py:569-577`), so there is no
  material-master feed. "Shipping" occurs only as fields inside the receiving
  message (`ShippedFrom`, `ShippingCondition`). Therefore §2 defines models
  only for what exists: the receiving schedule and receiving confirmation as
  B2MML standard objects, plus the (non-B2MML, internal) DLQ envelope.
- `pollInboundOrders()` (`code.py:935-957`) has no caller in the repo; its
  runtime use is **unknown**. The live inbound path is the tag-change hook.
- A Cirrus default Sparkplug B namespace (`spBv1.0/#`,
  `default-namespace/Sparkplug B/config.json:5`) exists in config with no
  publisher code or ERP use in this repo; it is out of scope here.

---

## 2. JSON models (UNS canonical payloads per `uns-iso-openapi`)

Canonical JSON is the source of truth (skill Rule 4): `snake_case`
properties, bare root objects (no XML-style wrappers), ISO primitives
(Rule 1), and the required metadata envelope on every canonical payload
(Rule 2). Only fields the MES code actually uses are modelled in v1 (§3.4
reserves the rest). B2MML/PascalCase survives only on the far side of the
future translator (§3/§5).

Envelope (every model below): `schema_version` (semver string, profile
`"1.0.0"`), `message_id` (UUIDv4, publisher-minted), `timestamp`
(ISO 8601 UTC with `Z`, publisher-stamped at publish time — no legacy
source field), `source_system` (publisher identity string).

Quantities are `{value: number, unit_code: string}` with UN/ECE Rec 20
codes (`KGM`, not `KG`) — never stringified numbers.

### 2.1 `receiving_order` (inbound, replaces `RECEIVESCHED`)

| JSON property | Type | Required | Legacy source (§3) |
|---|---|---|---|
| `schema_version`, `message_id`, `timestamp`, `source_system` | envelope (above) | yes | publisher-minted by translator (§3.1) |
| `order_id` | string | yes | `RcvngOrderNum` |
| `expected_arrival` | string (date-time, `Z`) | yes | `RequestedDeliveryDateTime` (UTC assumption, D7) |
| `lines[]` | array ≥1 | yes | one per `ReceivingOrderItems_Row` (all preserved; MES v1 processes `lines[0]` only, §7 Q6) |
| `lines[].material_id` | string | yes | `SAPMaterialNum` |
| `lines[].expected_quantity.value` | number > 0 | yes | `ActualDeliveredSalesQuantity` |
| `lines[].expected_quantity.unit_code` | string (UN/ECE) | yes | `SalesUOM` via unit mapping (`KG`→`KGM`, §3.1) |

Skill-listed `receiving_order` fields with no v1 source stay out:
`supplier_id`, `purchase_order_ref`, `delivery_note_ref`, `status`,
`gtin`, `lot_id`, `expiration_date`, `sscc` (D1/D2, §3.4).

Example (values from `receivesched-template.xml`, normalized per §3.1):

```json
{
  "schema_version": "1.0.0",
  "message_id": "3f8a1c2e-5b6d-4e7f-9a2b-1c3d4e5f6a7b",
  "timestamp": "2026-12-31T14:54:00Z",
  "source_system": "erp-translator",
  "order_id": "TST_RCV_000001",
  "expected_arrival": "2020-08-14T11:33:31Z",
  "lines": [
    {
      "material_id": "R100SUG1000",
      "expected_quantity": { "value": 10000, "unit_code": "KGM" }
    }
  ]
}
```

Profile JSON Schema (draft 2020-12; `additionalProperties: false` —
extension only by reviewed schema change, Rule 5.5):

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "receiving_order-v1.schema.json",
  "title": "receiving_order (receiving profile v1)",
  "type": "object",
  "additionalProperties": false,
  "required": ["schema_version", "message_id", "timestamp", "source_system", "order_id", "expected_arrival", "lines"],
  "properties": {
    "schema_version": { "type": "string", "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+$" },
    "message_id": { "type": "string", "format": "uuid" },
    "timestamp": { "type": "string", "format": "date-time" },
    "source_system": { "type": "string", "minLength": 1 },
    "order_id": { "type": "string", "minLength": 1 },
    "expected_arrival": { "type": "string", "format": "date-time" },
    "lines": {
      "type": "array", "minItems": 1,
      "items": {
        "type": "object", "additionalProperties": false,
        "required": ["material_id", "expected_quantity"],
        "properties": {
          "material_id": { "type": "string", "minLength": 1 },
          "expected_quantity": { "$ref": "#/$defs/Quantity" }
        }
      }
    }
  },
  "$defs": {
    "Quantity": {
      "type": "object", "additionalProperties": false,
      "required": ["value", "unit_code"],
      "properties": {
        "value": { "type": "number", "exclusiveMinimum": 0 },
        "unit_code": { "type": "string", "minLength": 1 }
      }
    }
  }
}
```

### 2.2 `work_performance` (outbound, replaces `RECEIVECONF` COMP and STRT)

| JSON property | Type | Required | Legacy source (§3) |
|---|---|---|---|
| envelope (as §2.1; MES-published values, §3.1) | — | yes | `message_id` = existing generated marker UUID (`code.py:1405-1413,1502-1509`) |
| `report_id` | string (UUID) | yes (profile) | same value as `message_id` (D4) |
| `order_id` | string | yes | `RcvngOrderNum` |
| `work_type` | enum `RECEIVING` | yes | constant (receiving operation) |
| `status` | enum `COMPLETED` (COMP) / `IN_PROGRESS` (STRT) | yes | legacy header `Status` (D6) |
| `produced_outputs[]` | array | COMP: ≥1 (one per lot); STRT: exactly 0 (prose rule, no `allOf` — §5 D5) | received lots |
| `produced_outputs[].product_id` | string | COMP yes | lot item (`SAPMaterialNum` source, `code.py:1222`) |
| `produced_outputs[].quantity.value` | number > 0 | COMP yes | lot `GoodsReceivedQty` (`code.py:1224`) |
| `produced_outputs[].quantity.unit_code` | string (UN/ECE) | COMP yes | lot unit (`SalesUOM` source, `code.py:1221`) via unit mapping |

Skill-listed fields with no v1 source stay out: `equipment_id`,
`shift_id`, `started_at`, `completed_at`, `consumed_materials[]`,
`downtime_events[]`, and per-output `lot_id`/`sscc`/`quality_status`/
`qc_params[]` (D1).

Example (COMP, one lot — illustrative values following `code.py:1211-1228`;
captured legacy shape `specs/013-order-start-strt-review/evidence/comp-before.xml`):

```json
{
  "schema_version": "1.0.0",
  "message_id": "9bad7a8b-1234-4abc-8def-0123456789ab",
  "timestamp": "2026-12-31T14:54:00Z",
  "source_system": "ignition-kanoa-mes",
  "report_id": "9bad7a8b-1234-4abc-8def-0123456789ab",
  "order_id": "TST_RCV_000001",
  "work_type": "RECEIVING",
  "status": "COMPLETED",
  "produced_outputs": [
    {
      "product_id": "R100SUG1000",
      "quantity": { "value": 10000, "unit_code": "KGM" }
    }
  ]
}
```

STRT is the same object with `status: "IN_PROGRESS"` and
`"produced_outputs": []` (legacy fixture shape:
`specs/013-order-start-strt-review/evidence/strt-fixture.xml`).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "work_performance-v1.schema.json",
  "title": "work_performance (receiving profile v1)",
  "type": "object",
  "additionalProperties": false,
  "required": ["schema_version", "message_id", "timestamp", "source_system", "report_id", "order_id", "work_type", "status", "produced_outputs"],
  "properties": {
    "schema_version": { "type": "string", "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+$" },
    "message_id": { "type": "string", "format": "uuid" },
    "timestamp": { "type": "string", "format": "date-time" },
    "source_system": { "type": "string", "minLength": 1 },
    "report_id": { "type": "string", "format": "uuid" },
    "order_id": { "type": "string", "minLength": 1 },
    "work_type": { "const": "RECEIVING" },
    "status": { "enum": ["COMPLETED", "IN_PROGRESS"] },
    "produced_outputs": {
      "type": "array",
      "items": {
        "type": "object", "additionalProperties": false,
        "required": ["product_id", "quantity"],
        "properties": {
          "product_id": { "type": "string", "minLength": 1 },
          "quantity": { "$ref": "#/$defs/Quantity" }
        }
      }
    }
  },
  "$defs": {
    "Quantity": {
      "type": "object", "additionalProperties": false,
      "required": ["value", "unit_code"],
      "properties": {
        "value": { "type": "number", "exclusiveMinimum": 0 },
        "unit_code": { "type": "string", "minLength": 1 }
      }
    }
  }
}
```

### 2.3 `dead_letter` (DLQ envelope, normalized to canonical form in v1)

The legacy-topic DLQ keeps its existing internal keys
(`code.py:869-873`) for any current consumer; the v1 topic carries the
normalized canonical form below (breaking change for that unknown
consumer — §7 Q9):

| JSON property | Type | Required | Meaning |
|---|---|---|---|
| envelope (`schema_version`, `message_id`, `timestamp`, `source_system`) | — | yes | MES-published (§3.1) |
| `order_number` | string \| null | yes (may be null) | `RcvngOrderNum` when parseable (`code.py:847-848,863`) |
| `error_reason` | string | yes | Failure reason, secrets redacted (`code.py:921`) |
| `raw_payload` | string | yes | Original payload byte-for-byte as text (JSON text on v1 topics) |

```json
{
  "schema_version": "1.0.0",
  "message_id": "3f8a1c2e-5b6d-4e7f-9a2b-1c3d4e5f6a7b",
  "timestamp": "2026-12-31T14:54:00Z",
  "source_system": "ignition-kanoa-mes",
  "order_number": "TST_RCV_000001",
  "error_reason": "expected_quantity.value must be greater than zero.",
  "raw_payload": "{ ...original rejected JSON text... }"
}
```

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "dead_letter-v1.schema.json",
  "title": "dead_letter (v1)",
  "type": "object", "additionalProperties": false,
  "required": ["schema_version", "message_id", "timestamp", "source_system", "order_number", "error_reason", "raw_payload"],
  "properties": {
    "schema_version": { "type": "string" },
    "message_id": { "type": "string", "format": "uuid" },
    "timestamp": { "type": "string", "format": "date-time" },
    "source_system": { "type": "string" },
    "order_number": { "type": ["string", "null"] },
    "error_reason": { "type": "string" },
    "raw_payload": { "type": "string" }
  }
}
```

### 2.4 Models explicitly not defined

Material master (`product_definition`), production/shipping/storing
orders, and telemetry events do not exist in this repo (§1.3) and are not
invented here; the skill's models for them apply when those flows exist.
No telemetry separation is needed in v1 — all payloads here are canonical
heavy objects. Legacy fields the skill models could carry but MES never
reads are reserved in §3.4, not modelled.

---

## 3. Field mapping: legacy XML value → canonical JSON path

Reading direction: each used legacy XML value lands in the canonical JSON
at the path shown; a future translator reverses the table to rebuild the
legacy XML (B2MML/PascalCase lives on the translator side only).
Usage evidence (per-tag reads/writes in `custom/erp/mqtt/code.py`): 14
fields are used by the legacy code in at least one direction, 25 are
parsed but never read. The v1 profile maps **9** of the used fields
(`DeliveryOrderNum`/`DeliveryOrderItem`/`RcvngOrderType`/`DeliveryComplete`/
`RcvngOrderItemNum` excluded by decision, §3.4).

### 3.1 Envelope and primitive normalization rules

| Concern | Rule |
|---|---|
| Envelope sourcing | Inbound: translator mints `message_id` (UUIDv4), stamps `timestamp` (publish time, UTC), sets `source_system` (its own identity — **unknown** value, §7 Q22; example uses `erp-translator`). Outbound: MES sets `message_id` = the existing generated marker UUID (`code.py:1405-1413,1502-1509`, already random-UUID v4), `timestamp` = publish time, `source_system` = proposed `ignition-kanoa-mes` (env-overridable, §6). Legacy envelope `MessageID` is **not** carried (the fixture value is a version-1 UUID, failing Rule 1) — correlation is on `order_id` (D6). Legacy `MessageType` is implied by topic + root model. |
| Timestamps | `expected_arrival` converts the legacy offset-less datetime (`2020-08-14T11:33:31`, patterns `code.py:486`) by **assuming UTC** and appending `Z` (D7, §7 Q23). Envelope `timestamp` is publisher-generated UTC per Rule 1. |
| Units | `SalesUOM`/lot unit (free text in Kanoa) maps through a translator/MES unit registry to UN/ECE Rec 20 `unit_code`. Evidenced mapping: `KG`→`KGM` only (the sole example value). Any other legacy unit is **unknown** until mapped (§7 Q21) — including the Kanoa-side consequence: newly created item units will be named by code (`KGM`) unless the JSON handler maps back (§6). |
| Numbers | Quantities become JSON numbers (`value: 10000`); legacy text is parsed (`float`, `code.py:534` semantics incl. tolerant numeric strings, §7 Q15) and re-emitted numerically. Identifier-like strings keep leading zeros as strings (`order_id`). |
| Identifiers | `order_id`, `material_id`/`product_id` are plain strings (skill Rule 1 identifier strings); no GTIN/SSCC source exists in the repo. |
| Empty/missing legacy values | Standard optional fields are **omitted** (canonical models have no other optional used fields in v1); missing ≡ today's empty string. Nothing is emitted as `null` inside canonical payloads except DLQ `order_number` (§2.3). |
| Namespaces/attributes/`_Columns`/`Table` | Legacy XML has no namespaces; `<Column>` attributes and `<Table>` names are Rowsets metadata, replaced contractually by §2 tables + schemas. A future translator re-emits template blocks from its own constants, as `code.py:22-77` does today (D10). Row-tag names (not column-metadata names) are authoritative for values (existing decision, inbound contract :72) — relevant used fields: `ActualDeliveredSalesQuantity`, `SalesUOM`, `SAPMaterialNum`, `PurchaseOrderMaterialDescription`. |
| Text trimming | Today values are stripped (`code.py:374-376,415`); producers emit trimmed strings, MES trims on ingest (§6). |

### 3.2 Inbound mapping (`RECEIVESCHED` → `receiving_order`)

| XML path | JSON path | Notes |
|---|---|---|
| `Header/MessageID` (+row repetitions) | — dropped; `message_id` minted fresh (§3.1) | legacy fixture UUID is v1, fails Rule 1 |
| `ReceivingOrderHeader_Row/RcvngOrderNum` | `order_id` | business key (`code.py:523`) |
| `ReceivingOrderItems_Row/RequestedDeliveryDateTime` | `expected_arrival` | required; due date; UTC assumption D7 |
| `.../RcvngOrderItemNum` | reserved (§3.4; legacy-required/persisted/echoed, excluded from v1 by decision) |
| `.../SAPMaterialNum` | `lines[].material_id` | required (`code.py:544`) |
| `.../PurchaseOrderMaterialDescription` | — **not mapped in v1** | ⚠ see note below |
| `.../ActualDeliveredSalesQuantity` | `lines[].expected_quantity.value` | required numeric > 0 (`code.py:534-538`) |
| `.../SalesUOM` | `lines[].expected_quantity.unit_code` | required; via unit mapping (`KG`→`KGM`) |
| all other header/item/text fields | reserved (§3.4) — not emitted in v1 | incl. `Status` (gate dropped, D2), delivery identifiers, `RcvngOrderType` |
| `*_Columns`, `Table` | §2 tables/schemas (D10) | translator constants |

⚠ `PurchaseOrderMaterialDescription` is used today (required; becomes the
Kanoa item description and order title, `code.py:545,666`) but the skill's
`receiving_order.lines[]` has **no description field**. Options: (a) drop
it in v1 JSON and let MES fall back to using `material_id` as the item
description/title when absent (behaviour change, flagged §7 Q26); (b) add
extension field `lines[].description` (D3-style deviation). **This spec
currently drops it** — MES handler: description := `material_id` when the
field is absent (§6). Overturn at approval if undesired.

MES-required inbound values in JSON terms: `order_id`, `lines[0].material_id`,
`lines[0].expected_quantity.value` (>0) + `.unit_code`,
`expected_arrival` — the analogue of `validateReceivesched`
`code.py:497-554`, minus the dropped status/`DeliveryOrderItem`/
`RcvngOrderItemNum` checks (D2/§3.4).

### 3.3 Outbound mapping (`RECEIVECONF` COMP/STRT → `work_performance`)

| Legacy value (builder source) | JSON path |
|---|---|
| `MessageID` (generated, `code.py:1204,1246`) | `message_id` **and** `report_id` (D4) |
| publish time (new) | `timestamp`; `source_system` per §3.1 |
| Header `RcvngOrderNum` | `order_id` |
| Header `Status` `COMP`/`STRT` (`code.py:1146`) | `status`: `COMPLETED` / `IN_PROGRESS` (upper-snake, Rule 1); translator derives legacy code (D6) |
| operation kind (constant) | `work_type: "RECEIVING"` |
| Row `SAPMaterialNum` (lot item, `code.py:1222`) | `produced_outputs[].product_id` |
| Row `PurchaseOrderMaterialDescription` (`code.py:1223`) | — not mapped in v1 (same ⚠ as §3.2; translator rebuild uses the item description it holds, or `product_id` fallback — §7 Q26) |
| Row `GoodsReceivedQty` (lot qty, `code.py:1224`) | `produced_outputs[].quantity.value` (JSON number) |
| Row `SalesUOM` (lot unit, `code.py:1221`) | `produced_outputs[].quantity.unit_code` via unit mapping |
| Row `DeliveryComplete` (`'1'` constant, `code.py:1225`), header `RcvngOrderType` (`PO` constant), delivery echoes, all other legacy tags (empty) | omitted (reserved §3.4; translator emits constants/empties on XML rebuild) |

Kanoa lot identity (`lotId`/`lotName`, internal `code.py:1085-1091`) has
no legacy outbound field and is not mapped (preserving current meanings).

### 3.4 Reserved registry (hidden in v1, extension path)

These legacy fields are **not** part of the v1 profile. Most are parsed
today but **never read** by any code path (verified per-tag against
`custom/erp/mqtt/code.py`; outbound they are emitted empty). Two —
`DeliveryOrderNum`/`DeliveryOrderItem` — *are* used by the legacy XML path
(required/persisted/echoed) but are excluded from the v1 JSON profile by
decision (not needed now). V1 producers must not emit reserved fields;
consumers ignore them if present. Future extension promotes an entry by
reviewed schema change (`additionalProperties: false`, Rule 5.5) — typed
field or v2 topic, no breaking change to v1 payloads.

| Reserved field | Legacy section | Evidence |
|---|---|---|
| `ReceivingPoint`, `VendorNum`, `VendorName1`, `VehicleID`, `ShippedFrom` | header row | only hardcoded empty outbound (`code.py:1150-1154`); never read inbound (note: skill `supplier_id` would come from `VendorNum` if ever promoted) |
| `Plant`, `StorageLocation`, `SAPBatchID`, `TransportationGroup` | item row | no read/write outside tag-list constants (skill `lot_id` would map `SAPBatchID` if promoted) |
| `ManufacturingDate`, `ShelfLifeExpiryDate`, `RequestedDeliveryDate`, `ItemDeliveryDate` | item row | never read (`RequestedDeliveryDate` hits are the `...DateTime` substring; skill `expiration_date` would map `ShelfLifeExpiryDate` if promoted) |
| `Inco1`, `Inco2`, `ShippingCondition`, `FreightOrder`, `FreightOrderItem`, `ScheduleAppointment`, `CarrierId`, `CarrierName`, `MeansOfTransport`, `ModeOfTransport`, `ItemStatus`, `ReturnItem` | item row | never read |
| `DeliveryOrderNum`, `DeliveryOrderItem` | item row (+ header echo) | legacy-used only: required/persisted/echoed (`code.py:528,550-551,778-779,1209,1216-1217,1251`); excluded by decision |
| `RcvngOrderType` | header row | inbound never read; outbound hardcoded `PO` constant (`code.py:1148,1208,1250`) |
| `DeliveryComplete` | item row | inbound never read; outbound constant `'1'` (`code.py:1225`) |
| `RcvngOrderItemNum` | item row | legacy-used only: required (`code.py:528,549`), persisted `mqttRcvngOrderItemNum` (`code.py:777`), echoed every COMP lot (`code.py:1219`); excluded from v1 by decision (no skill line-identity field) |
| `GoodsReceivedQty` (inbound direction), header-row `DeliveryOrderNum` (inbound) | item/header row | direction-reserved (§3.2–§3.3) |
| `TextID`, `TextDescription`, `TextValue` (+ text-row instances) | text section | section never parsed (`code.py:455-465`) |

Outbound, the translator re-emits reserved fields empty (plus the `PO` /
`DeliveryComplete` constants) exactly as today. Inbound, a translator
producing v1 drops reserved values at the boundary; for never-read fields
MES ignored them already (behaviour-preserving), and for the delivery
identifiers and `RcvngOrderItemNum` the JSON path simply stops
persisting/echoing them (legacy XML
path unaffected). Promoting an entry later only requires a schema revision
plus the translator emitting it.

---

## 4. MQTT topics that use JSON (v1, UNS pattern)

Approved approach: parallel versioned topics. Legacy XML topics keep working
unchanged during transition; JSON topics are additive. Topic pattern per
skill Rule 2: `uns/v1/<site>/<area>/<line>/<entity>/<message_type>` with
canonical heavy-object entities `orders` / `performance`. Defaults below are
configurable via new environment variables (§6). The `<line>` segment value
is **unknown** in this repo (no line concept exists in the code) — D8/§7 Q20;
topics cannot be finalized until it is chosen. Broker endpoint and
credentials are environment-supplied and are not reproduced here.

| Topic (default) | Direction | Publisher | Subscriber | Model | QoS | Retain |
|---|---|---|---|---|---|---|
| `uns/v1/training-plant/receiving/<line>/orders/receiving_order` | inbound | Future translator (out of scope) / test tool (§6) | MES via Cirrus namespace `ERP Receiving Orders JSON` → tag-change hook → `handleInboundOrder` JSON path | `receiving_order` | 1 | `false` (publisher requirement for v1; current XML inbound retain **unknown**, §7 Q11) |
| `uns/v1/training-plant/receiving/<line>/performance/work_performance` | outbound | MES (`publishCompletionOnce`/`publishStartOnce`, JSON builders) | Future translator → ERP; **and** MES loopback namespace `ERP Receiving Confirmations JSON` for sent-verification | `work_performance` (`COMPLETED`=COMP / `IN_PROGRESS`=STRT) | 1 | `false` (as today, `code.py:1416,1512`) |
| `uns/v1/training-plant/receiving/<line>/orders/dead_letter` | outbound (dead-letter) | MES (`publishToDlq` JSON path) | **Unknown** (no consumer in repo, as today) | `dead_letter` | 1 | `false` (as today, `code.py:874`) |

Site token `training-plant` follows the existing topic prefix
(`README.md:246-248`); area `receiving` is the only functional area in the
repo. Neither is verified against any site/area master data (none exists).

Cirrus carriage (decided, §7 Q10): new custom namespaces mirror the
existing ones with `jsonPayload: false` (raw string tag, QoS 1), so hooks,
pending/sent markers, retry timer, and loopback-by-`message_id` work
unchanged; Ignition code decodes JSON text (`system.util.jsonDecode`).
Parsed-tag mode (`jsonPayload: true`) is deferred to a future version.

---

## 5. Alignment: `uns-iso-openapi` (primary), ISA-95/B2MML (translator reference)

### 5.1 Skill compliance checklist (Rules 1–5)

| Rule | Verdict |
|---|---|
| 1 Timestamps `Z` | Compliant: `timestamp`/`expected_arrival` are UTC `Z` strings (D7 assumption flagged). No durations/currencies/countries/languages occur in this exchange. |
| 1 Units UN/ECE | Compliant in model (`unit_code: "KGM"`); mapping registry evidenced only for `KG`→`KGM` (D8). |
| 1 Quantities numeric | Compliant: `value` is a JSON number everywhere. |
| 1 Identifiers | Compliant: `message_id` UUIDv4 minted by publisher; business IDs are strings. No GTIN/SSCC exists in repo data. |
| 1 Enums UPPER_SNAKE | Compliant: `status`/`work_type` values from the skill lists. |
| 2 Naming/topics/envelope | Compliant: `snake_case` properties and topic segments; `uns/v1/…` pattern; envelope on every canonical payload. `<line>` value unknown (D8). |
| 2 Arrays | Compliant: arrays only for genuine multiplicity (`lines[]`, `produced_outputs[]`); no single-element wrapper arrays. |
| 3 Allowed fields | Profiled: §2 uses the used subset of the skill's `receiving_order`/`work_performance` fields; omissions are D1/D3. |
| 4 XML/B2MML interoperability | Compliant: canonical JSON is the source of truth; legacy PascalCase/B2MML stays behind the (future, out-of-scope) translator; no B2MML wrappers in JSON. |
| 5 Audit/extension | Compliant: fields cross-checked against code (§3); unused fields hidden by explicit decision with reserved registry (§3.4); schemas `additionalProperties: false` for reviewed-change extension. |

### 5.2 Deviations (complete list)

- **D1 Profile subsets.** Skill fields with no used legacy source are
  omitted in v1: receiving — `supplier_id`, `purchase_order_ref`,
  `delivery_note_ref`, `status`, `gtin`, `lot_id`, `expiration_date`,
  `sscc`; work performance — `equipment_id`, `shift_id`, `started_at`,
  `completed_at`, `consumed_materials[]`, `downtime_events[]`, per-output
  `lot_id`/`sscc`/`quality_status`/`qc_params[]`. (Several are the §3.4
  reserved fields under skill names; promotion path is schema revision.)
- **D2 Inbound `status` absent.** The skill lists `status` on
  `receiving_order`; v1 omits it by your earlier approved removal (the
  legacy `CRT` gate is dropped; the topic + root model define the create).
- **D3 No `line_id` extension (approved removal).** An extension
  `line_id` carrying `RcvngOrderItemNum` was considered and removed: the
  value is echo-only (required/persisted/echoed in legacy, no MES logic
  branches on it), so v1 lines/outputs carry no line identity. The legacy
  field is reserved (§3.4); the translator emits it empty on XML rebuild.
- **D4 `report_id` = `message_id`.** Duplicated by profile choice so both
  skill envelope and work-performance identity are served; no distinct
  legacy source exists.
- **D5 No `allOf`.** The COMP≥1 / STRT=0 `produced_outputs` rule is prose
  (§2.2), not schema conditionals — approved removal; builders enforce it.
- **D6 Legacy envelope dropped.** `MessageID` (v1 UUID in fixtures) and
  `MessageType` are not carried; `message_id` is freshly minted UUIDv4 by
  whichever side publishes. Correlation keys on `order_id` (as today).
- **D7 UTC assumption.** Legacy offset-less datetimes are converted as if
  UTC (`Z` appended). If ERP localises times, the translator must convert
  properly instead (§7 Q23).
- **D8 Units registry incomplete.** Only `KG`→`KGM` is evidenced (sole
  example unit). Other legacy units need UN/ECE mapping before use; the
  Kanoa item-unit consequence is §7 Q21.
- **D9 Description dropped (⚠ §3.2/§3.3).** `PurchaseOrderMaterialDescription`
  is code-used (required; item description + order title) but has no field
  in the skill's line/output models. V1 drops it; MES falls back to
  `material_id` as description/title. Overturn by adding an extension
  `description` field (then this deviation closes).
- **D10 Rowsets metadata.** `_Columns`/`Table` are not JSON instance data;
  §2 tables + schemas replace them contractually and a future translator
  holds template constants (mirroring `code.py:22-77`). `SQLDataType="1"`
  meaning remains **unknown**.
- **D11 Topics.** `<line>` segment value unknown (no line model in repo);
  site token `training-plant` assumed from the existing topic prefix;
  `dead_letter` message_type is an extension of the canonical entity set.
- **D12 DLQ normalized breaking change.** V1 DLQ renames keys to
  snake_case + envelope (§2.3); the legacy-topic DLQ keeps today's keys.
  Consumer is **unknown** (§7 Q9).
- **D13 `work_type` constant.** `RECEIVING` on every outbound payload (the
  only operation this exchange performs). Inbound model has no work_type
  field per the skill's `receiving_order` list.
- **D14 B2MML/OPC UA/HiveMQ positions superseded for JSON.** B2MML V7
  object shapes (`OperationsSchedule`/`WorkPerformance`, PascalCase,
  wrapped roots, `QuantityString`) are now translator-side reference only —
  verified element names remain useful for that adapter (§5.4) but the JSON
  no longer claims B2MML validity. OPC UA Job Control remains a semantic
  analogy translator-side; HiveMQ's UNS hierarchy guidance is superseded
  by the skill's topic pattern for this spec.

### 5.3 Alignment summary

The v1 payloads conform to `uns-iso-openapi` Rules 1–5 as a profile
(§5.1), with deviations D1–D14. B2MML/ISA-95 alignment now applies to the
*translator mapping* (§3), whose B2MML element anchors are listed in §5.4.

### 5.4 Sources checked for this section

| Source | What was actually checked | Result |
|---|---|---|
| Project skill `uns-iso-openapi` (`.opencode/skills/uns-iso-openapi/SKILL.md`) | Full text: ISO primitives/enums, naming/topic pattern, metadata envelope, allowed model fields, B2MML interoperability, audit workflow | **Verified** — primary normative source for §2/§4/§5.1; applied fully per approval |
| B2MML repo `MESAInternational/B2MML-BatchML` | README (B2MML = XML implementation of ANSI/ISA-95 aka IEC/ISO 62264; B2MML-JSON auto-generated, unchecked) + XSDs (`Version 0701`: `OperationsSchedule`, `WorkPerformance`, `OperationsPerformanceTypes`, `Common`, `CoreComponents`) | **Verified** for translator-side mapping anchors previously cited (schedule/request/segment/material-requirement, job-response/material-actual, quantity/property shapes); JSON makes no B2MML-validity claim (D14) |
| ISA-95 Part 1:2025 / Part 2:2018 previews | Front matter only (scope/terminology; object-model clauses beyond preview) | **Not verified** beyond scope (unchanged) |
| ISA-95 Part 5 preview; IEC 62264-2:2026 preview | Fetches returned HTML, not PDFs | **Not verified** (unchanged) |
| OPC UA ISA-95 Job Control (OPC-10031-4) | §§4.1–4.3 concepts (job order/response, material requirement/actual) | Verified as translator-side analogy only (D14) |
| HiveMQ UNS guide | ISA-95 hierarchy + versioning rationale | Verified; topic pattern superseded by the skill (D14) |

---

## 6. Code changes needed (by file), migration, testing, rollback

No code is changed by this specification. When implementation is approved,
the changes are confined to the existing ERP MQTT surface; `kanoaAPP` and
`KANOA_SCRIPTS` stay untouched (same guard as specs 011/013):

| File | Change |
|---|---|
| `services/ignition/projects/kanoaCustomCore/ignition/script-python/custom/erp/mqtt/code.py` | `getConfig` (:183-211): add v1 topic env vars (proposed `MQTT_TOPIC_ORDERS_V1`, `MQTT_TOPIC_CONFIRMATIONS_V1`, `MQTT_TOPIC_DLQ_V1` with §4 defaults once `<line>` is chosen) and the outbound format toggle (§7 Q16); add `source_system` config (proposed env `MQTT_SOURCE_SYSTEM`, default `ignition-kanoa-mes`) and a unit-code map constant (seeded `KG`→`KGM`, §3.1). `applyBrokerConfiguration` (:265-290): add JSON orders + loopback-confirmations namespaces for the `uns/v1/…` subscriptions. New `parseReceiveschedJson` beside `parseReceivesched` (:435): `system.util.jsonDecode`, extract per §3.2 (`order_id`, `lines[0]` material/quantity, `expected_arrival` with `Z`-aware parsing; no line identity read in v1, §3.4) into today's internal dicts so `validateReceivesched` (:497) and downstream are reused unchanged (tolerant coercions per §7 Q15: numeric strings accepted for `value`; reserved/unknown properties ignored); item description falls back to `material_id` (§3.2 ⚠); unit handling per §3.1 (pass `unit_code` through as the item unit name unless a back-mapping to legacy names is decided, §7 Q21). New JSON builders beside `buildReceiveconf`/`buildCompPayload`/`buildStrtPayload` (:1116-1253): construct §2.2 `work_performance` (`system.util.jsonEncode`) — `message_id` = existing marker UUID, `timestamp` = now formatted ISO-UTC, typed quantities as JSON numbers with mapped `unit_code`s, `status` per D6 (no bag echoes in v1; legacy constants are translator-emitted, §3.3). `handleInboundOrder` (:881): format dispatch via its existing `topic` parameter (or a format argument from the hook); keep once-only markers, DLQ, logging unchanged. `publishToDlq` (:851): v1 topic + §2.3 normalized keys/envelope. `_extractOrderNumber` (:835-848): JSON path extraction (`order_id`) beside the XML regex. `_loopbackTagPath` (:1275-1285): select loopback tag by format (generated `message_id` searched in raw JSON text, unchanged). `publishCompletionOnce`/`publishStartOnce` (:1354,1444): builder/topic/loopback by the format toggle; locks, markers, grace periods unchanged. Decide the fate of caller-less `pollInboundOrders` (:935) — keep, fix path, or remove (caller **unknown**). |
| `services/ignition/projects/kanoaCustomCore/ignition/script-python/custom/ops/receiving/code.py` | No change expected: call sites (:487 STRT, :1277 COMP) go through the `publish*Once` wrappers; format is internal to `custom.erp.mqtt`. |
| `services/ignition/projects/kanoaCustomCore/ignition/tag-change/ERP Receiving Orders/` (new sibling resource, e.g. `ERP Receiving Orders JSON`) | Second thin Gateway Event Script hook on the v1 tag → same `custom.erp.mqtt.handleInboundOrder` with v1 topic. Timer hook unchanged (`retryPendingConfirmations` already format-agnostic once builders dispatch). |
| `services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/custom-namespace/` + `namespace-server-set/` | Two new namespace configs (`ERP Receiving Orders JSON`, `ERP Receiving Confirmations JSON`) + `Default Set` mappings, mirroring `ERP Receiving Orders/config.json:1-11` / `ERP Receiving Confirmations/config.json:1-11` with `uns/v1/…` subscriptions, QoS 1, raw-string carriage (§4, §7 Q10). Runtime `updateConfig` in `applyBrokerConfiguration` remains the credential-safe application path. |
| `docker-compose.yaml` (:107-118 area), `.env.example` (:19-33 area) | Add v1 topic variables with §4 defaults next to existing `MQTT_TOPIC_*`; no credential values. |
| `tools/create-receiving-order.sh` (:28,69) | Add a JSON mode publishing a `receiving_order` example (new fixture, e.g. `specs/011-mqtt-erp-receiving/contracts/receiving-order-template.json` derived from §2.1) to the v1 orders topic (topic from env once `<line>` is chosen); keep XML mode as-is. |
| `README.md` (:222-328) | Document v1 topics/models, parallel-run state, and point here; do not alter legacy-topic documentation until retirement. |
| (optional, implementation-time) `docs/schemas/*.json` | Extract §2 schemas as standalone files for translator/test-tool validation. Not runtime-loaded by Ignition (no JSON-Schema validator exists in the Jython code today; hand validation stays). |

Explicit non-changes: broker service, Cirrus server/credentials handling,
Kanoa order/item/lot writes (other than the §3.2 description fallback),
metadata marker names, operator workflow.

**Migration steps**

1. Choose the `<line>` segment value (§7 Q20) and finalize §4 defaults.
2. Deploy MES JSON support dormant: new namespaces/hooks/config land, but no
   publisher sends to v1 topics. Legacy XML path untouched and still the
   only live path.
3. Verify with the test tool: publish a §2.1-shaped `receiving_order` to the
   v1 orders topic; confirm exactly one order (duplicate creates none),
   COMP/STRT `work_performance` on the v1 performance topic
   (loopback-verified, markers set), malformed JSON → no order + one v1 DLQ
   message.
4. Cut over per direction: the future translator (out of scope) switches
   inbound publishing to v1 and/or outbound consumption to v1, and MES
   flips `MQTT_CONFIRMATIONS_FORMAT` to `json` for outbound. Prefer
   flipping when no unconfirmed pending markers exist (drain first); a
   pending retry after the flip publishes the same `message_id` in JSON on
   the v1 topic and loopback-verifies there (§7 Q16). Never both formats
   for the same order at the same time — the sent-markers prevent a second
   COMP/STRT for an order already confirmed in either format.
5. Retire XML topics/namespaces/handlers only after v1 evidence exists for
   COMP/STRT/DLQ (mirrors the spec 011/013 evidence practice). Retirement
   itself is a later, separate change.

**Testing**

- Jython 2.7 compile of changed `.py` files (repo gate; no unit harness
  exists — `specs/011-mqtt-erp-receiving/plan.md:19`), plus `git diff`
  guards that `kanoaAPP`/`KANOA_SCRIPTS` are untouched and no secret values
  are added.
- Validate every §2 example against its schema (any JSON-Schema validator
  in the dev environment; not a runtime dependency). Primitive checks per
  skill Rule 1 (Z timestamps, numeric quantities, UN/ECE codes, enums).
- End-to-end on the local stack per `specs/011-mqtt-erp-receiving/quickstart.md`
  patterns, against v1 topics: happy-path schedule→start(STRT)→close(COMP,
  one `produced_outputs` entry/lot, non-cumulative quantities); duplicate
  delivery; two-line payload (first-line rule + warning); malformed JSON
  and missing-required → DLQ, no order; broker-down → pending retained →
  retry after restart with same `message_id`, exactly one confirmation;
  non-`ERP_MQTT` orders publish nothing (existing gates,
  `code.py:1371-1378,1467-1470`).

**Rollback**

- Parallel phase: stop publishing to v1 topics (test tool/translator switch
  back to legacy topics); optionally remove/disable the two v1 namespaces
  and hook. Legacy XML handling was never modified functionally, so rollback
  needs no data migration: orders created via JSON are the same Kanoa orders
  (upsert by `RcvngOrderNum` = `order_id`), and already-sent COMP/STRT
  markers correctly suppress re-sends on the legacy path. Caveat: a
  confirmation already consumed by ERP in JSON format exists only there —
  rollback of *consumption* is the translator's/ERP's concern, out of scope
  here.

---

## 7. Open questions

Defaults already applied above are noted; none of these block writing this
spec, but each would change implementation or translator work. Four items
were settled as documented decisions after the builder check (Q6, Q10, Q15,
Q16) — they are the author's calls for the approver to overturn, recorded
here so a builder need not guess:

1. **Translator ownership/timing.** Who builds the XML↔JSON translator, when
   does it switch each direction, and how is “done” proven per direction?
   (Blocks migration step 4 only.)
2. **`SAPBatchID` equivalence — moot in v1.** Reserved (§3.4; skill
   `lot_id` candidate if ever promoted).
3. **Vendor naming — moot in v1.** Reserved (§3.4).
4. **Date formats.** Reserved legacy dates are moot in v1; remaining: the
   `expected_arrival` UTC assumption (Q23).
5. **Flag domain — moot in v1.** Both flags reserved (§3.4).
6. **Multi-line inbound — DECIDED (author's call):** v1 keeps first-line
   processing (extras preserved in JSON, dropped by MES with today's
   warning, `code.py:512`); honouring all lines remains a future feature.
7. **`ReceivingOrderTexts` — moot in v1.** Reserved (§3.4).
8. **`_Columns`/`Table` round-trip.** Confirm the ERP receiver needs the
   blocks verbatim today and that a future translator will hold them as
   constants (D10).
9. **DLQ consumer.** Who reads the DLQ topic, with what retention/size
   expectations — and does the v1 snake_case DLQ (§2.3) break it? (Legacy
   topic keeps today's keys in the parallel phase.)
10. **Cirrus JSON carriage — DECIDED (author's call):** raw-string tag +
    `jsonDecode` is required for v1 (`jsonPayload: false`, mirroring
    `code.py:270,280`); parsed-tag mode deferred (spike needed).
11. **Inbound retain/QoS on the wire.** Current ERP-side retain is unknown;
    v1 publishers must use QoS 1 / retain `false` per §4 — confirm acceptable.
12. **Unit codes.** Mapping registry beyond `KG`→`KGM` is unknown (Q21).
13. **`pollInboundOrders` fate.** No caller in repo (caller **unknown**):
    keep/fix/remove during JSON implementation?
14. **Message identity semantics.** `message_id` is publisher-minted per
    envelope rules (D6); correlation remains on `order_id` — confirm the
    legacy `MessageID` needs no preservation.
15. **Schema enforcement — DECIDED (author's call):** hand validation
    mirroring `validateReceivesched` (`code.py:497`) plus tolerant coercion
    (numeric strings accepted for `value`); no validator embedded in
    Jython 2.7. Unknown properties: canonical schemas are
    `additionalProperties: false` for producers/translator validation;
    the MES handler ignores unknowns (strict contract for producers,
    tolerant consumer at runtime — §3.4).
16. **Outbound format selection — DECIDED (author's call):** global
    per-direction toggle (`MQTT_CONFIRMATIONS_FORMAT`, default `xml`);
    inbound selected by namespace/topic (§6).
17. **Operations kind — superseded.** `work_type: "RECEIVING"` constant
    (skill enum) replaced the earlier Inventory/Production question.
18. **ID allocation — superseded.** Envelope `message_id` + `order_id`
    (§2/§3.1) replaced the B2MML ID allocation.
19. **Storage-location kind — moot in v1.** Reserved (§3.4).
20. **UNS `<line>` segment + site token.** No line exists in the repo;
    choose the segment value (or an agreed filler) and confirm site token
    `training-plant` before §4 defaults can be finalized. Blocks migration
    step 1 only.
21. **Unit-code compatibility.** Legacy Kanoa item units are free-text
    names (`KG`); canonical `KGM` will create distinct units unless the
    JSON handler back-maps codes to legacy names. Decide: pass through
    (new `KGM` units), back-map (translator/MES registry), or rename
    existing units. Also: full legacy→UN/ECE registry beyond `KG`.
22. **`source_system` values.** Translator identity (inbound) and MES
    outbound string (`ignition-kanoa-mes` proposal) — confirm naming.
23. **`expected_arrival` timezone.** Legacy datetimes carry no offset;
    v1 assumes UTC (D7). Confirm ERP times are UTC or supply the offset
    rule for the translator.
24. **Inbound `status` deviation (D2).** Skill lists `status` on
    `receiving_order`; v1 omits it (your approved status removal extends
    here). Confirm the deviation is acceptable, or add a mapped enum
    (e.g. `RELEASED` for create) — which would reintroduce semantics this
    specification deliberately dropped.
25. **Description field (⚠ §3.2).** Drop `PurchaseOrderMaterialDescription`
    in v1 with MES fallback to `material_id` (current spec), or add
    extension `lines[].description` / `produced_outputs[].description`?
    Affects item descriptions and order titles in Kanoa.
