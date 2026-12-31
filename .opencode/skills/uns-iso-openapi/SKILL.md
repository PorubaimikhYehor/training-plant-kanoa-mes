---
name: uns-iso-openapi
description: >
  Enforces ISO/IEC 62264 (ISA-95), GS1 EPCIS, and ISO primitive formats when
  generating, extending, or auditing OpenAPI schemas, JSON payloads, and XML
  messages for MQTT Unified Namespace (UNS) systems. Covers production,
  receiving, shipping, storing orders, work performance reports, material
  consumption, product definitions, and lightweight UNS telemetry events.
---

# UNS ISO OpenAPI Skill

## Trigger Conditions
Use this skill whenever asked to:
- Generate or update OpenAPI 3.x schemas for UNS/MQTT topics.
- Validate, normalize, or refactor existing JSON or XML (e.g., B2MML) payloads.
- Define or extend fields for:
  - `production_order`
  - `receiving_order`
  - `shipping_order`
  - `storing_order`
  - `work_performance` (consumed materials, outputs, downtime, QC)
  - `product_definition`
  - `telemetry_event` (lightweight state/delta messages for MQTT)

## Hard Rules

### 1. Primitive & Enum ISO Formats
- **Timestamps**: ISO 8601 UTC with explicit timezone (`format: date-time`, e.g., `2026-12-31T14:54:00Z`). Naive timestamps without `Z` or `±HH:MM` are forbidden.
- **Durations**: ISO 8601 (`PT1H30M`).
- **Currencies**: ISO 4217 alpha-3 (`EUR`, `USD`).
- **Countries**: ISO 3166-1 alpha-2 (`ES`, `UA`).
- **Languages**: ISO 639-1 (`en`, `es`, `uk`).
- **Units of measure**: UN/ECE Rec 20 / IEC 62264 codes (`KGM`, `MTR`, `C62`, `LTR`). Do not use informal strings like `KG` or `PCS`.
- **Numeric values**: Represent quantities as JSON `number` (`value: 10000`), never as stringified numbers (`"10000"`).
- **Identifiers**: UUIDv4 or GS1 / ISO/IEC 15459 strings (`gtin`, `sscc`, `lot_id`).
- **No ad-hoc enums**: Use `UPPER_SNAKE_CASE` mapped to IEC 62264 / ISA-88 states:
  - Order/Job states: `DRAFT`, `RELEASED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `HOLD`.
  - Quality states: `QUARANTINE`, `RELEASED`, `REJECTED`, `HOLD`.
  - Work/Operation types: `PRODUCTION`, `RECEIVING`, `SHIPPING`, `STORING`, `INVENTORY`.

### 2. Naming, Structure & MQTT Topic Pattern
- Use `snake_case` for JSON properties and MQTT topic segments.
- Avoid single-element arrays unless the domain genuinely supports multiplicity.
- Topic structure: `uns/v1/<site>/<area>/<line>/<entity>/<message_type>`
  - Canonical heavy objects: `orders`, `performance`, `master-data`.
  - Lightweight events/deltas: `telemetry`, `state`, `events`.
- Required metadata envelope on every canonical payload:
  - `schema_version` (semver, e.g. `"1.0.0"`)
  - `message_id` (UUIDv4)
  - `timestamp` (ISO 8601 UTC)
  - `source_system` (string)

### 3. Allowed Model Fields

#### Canonical Orders & Definitions (IEC 62264 / ISA-95 + GS1)
- **Production Order (`production_order`)**:
  - `order_id`, `external_id`, `status`, `product_id`, `bom_version`, `planned_quantity` (`{ value, unit_code }`), `scheduled_start`, `scheduled_end`, `work_center_id`, `shift_id`, `lot_requirements[]`.
- **Receiving Order (`receiving_order`)**:
  - `order_id`, `supplier_id`, `purchase_order_ref`, `delivery_note_ref`, `status`, `expected_arrival`, `lines[]` (`material_id`, `gtin`, `expected_quantity`, `lot_id`, `expiration_date`, `sscc`).
- **Shipping Order (`shipping_order`)**:
  - `order_id`, `customer_id`, `status`, `requested_ship_date`, `carrier_id`, `shipping_doc_ref`, `destination_address` (must include ISO 3166 `country_code`), `lines[]` (`product_id`, `gtin`, `lot_id`, `quantity`, `sscc`).
- **Storing Order (`storing_order`)**:
  - `order_id`, `operation_type` (`PUTAWAY` | `PICK` | `TRANSFER` | `COUNT`), `status`, `source_location_id`, `source_bin_id`, `target_location_id`, `target_bin_id`, `reservation_ref`, `adjustment_reason`, `lines[]` (`material_id`, `lot_id`, `quantity`).
- **Work Performance (`work_performance`)**:
  - `report_id`, `order_id`, `work_type`, `status`, `equipment_id`, `shift_id`, `started_at`, `completed_at`, `consumed_materials[]` (`material_id`, `lot_id`, `quantity`), `produced_outputs[]` (`product_id`, `lot_id`, `sscc`, `quantity`, `quality_status`, `qc_params[]`), `downtime_events[]`.
- **Product Definition (`product_definition`)**:
  - `product_id`, `gtin`, `name`, `version`, `lifecycle_status`, `base_unit` (UN/ECE Rec 20), `dimensions` (ISO units), `shelf_life_duration` (ISO 8601), `attributes[]`.

#### Logistics & Track-and-Trace Extensions (GS1 EPCIS)
Use for pallet/case aggregation, receiving, and shipping events when full traceability is required:
- `epcis_event_type` (`ObjectEvent` | `AggregationEvent` | `TransactionEvent`)
- `biz_step` (e.g., `receiving`, `shipping`, `storing`, `packing`)
- `disposition` (e.g., `active`, `in_transit`, `quarantined`)
- `parent_id` / `child_epcs[]` (e.g., `sscc` containing `gtin` + `lot_id`)

#### Lightweight UNS Layer (High-Frequency MQTT)
Do **not** publish full nested `work_performance` or `operations_schedule` objects for high-frequency sensor tags or minor state updates. Use flat delta payloads:
- `schema_version`, `message_id`, `timestamp`, `source_system`, `entity_id`, `event_type`, `state` / `metric_name`, `value`, `unit_code`.

### 4. XML / Legacy Interoperability (B2MML)
- Keep OpenAPI/JSON (`snake_case`) as the single source of truth.
- Handle `PascalCase` XML/B2MML tags via edge/bridge adapters or OpenAPI `xml:` annotations — never mix XML-style wrapper arrays into canonical JSON.

### 5. Audit Workflow (Existing JSON / XML / Codebase)
1. Validate every field name, type, unit, timestamp, and enum against Rules 1–3.
2. Flag non-ISO formats and provide exact normalized replacements.
3. Separate canonical order/report payloads from lightweight telemetry where applicable.
4. Cross-check fields against the codebase (producers, consumers, validators, DB mappers).
5. If a field is unused, **do not delete it silently** — ask whether to hide/deprecate it (`deprecated: true` in OpenAPI) and keep an explicit extension strategy (`additionalProperties: false` with reviewed changes).
