# kanoa-docker-template

A template repository for spinning up a local - version controlled [Ignition](https://inductiveautomation.com/)
gateway with KanoaMES and a SQL Server database via Docker Compose. Use it as the
starting point for your own implementation.

> [!WARNING]
> This repository is intended for development use only. Deploying this Docker stack in a production environment violates Microsoft SQL Server's licensing terms.

## Services

| Service | Image | Description |
| --- | --- | --- |
| `db` | `mcr.microsoft.com/mssql/server:2022-latest` | SQL Server (Developer edition) |
| `db-init` | `mcr.microsoft.com/mssql-tools:latest` | One-shot job that creates the application database on startup, then exits |
| `mosquitto` | `docker.io/library/eclipse-mosquitto:2.0.18` | Local, internal-only MQTT broker for the ERP receiving integration (auth on, no host port) |
| `kanoa` | `inductiveautomation/ignition:8.3.10` | Ignition gateway with the Embr Charts(6.0.1), KanoaMES(1.15.11), and Cirrus Link MQTT Engine modules |

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and Docker Compose
- (Optional) An external [Traefik](https://traefik.io/) proxy if you want to use
  hostname-based routing instead of direct port access.

## Getting started

1. **Create your environment file.** Copy the example and adjust the values:

   ```bash
   cp .env.example .env
   ```

   The `.env` file is gitignored, so your secrets stay local.

2. **Set the SQL Server SA password** in `.env`. SQL Server requires a strong
   password — at least 8 characters using at least three of: uppercase,
   lowercase, digits, and symbols. Compose will refuse to start if `SA_PASSWORD`
   is unset.

   ```ini
   SA_PASSWORD=YourStrongP@ssw0rd
   ```

3. **Start the stack:**

   ```bash
   docker compose up -d
   ```

   On startup, the `kanoa` gateway waits for the `db` service to pass its
   healthcheck before launching, so Ignition never comes up before SQL Server is
   ready to accept connections.

## Common commands

The most-used Docker Compose commands (the compose file selection, including any
local overrides, is driven by `COMPOSE_FILE` in `.env`):

| Command | Description |
| --- | --- |
| `docker compose up -d` | Start the stack in the background |
| `docker compose down` | Stop and remove the containers |
| `docker compose restart` | Restart the stack |
| `docker compose logs -f` | Tail all logs (`docker compose logs -f kanoa` for one service) |
| `docker compose ps` | Show running services |
| `docker compose exec kanoa bash` | Open a shell in the Ignition container |
| `docker compose exec db bash` | Open a shell in the db container |
| `docker compose config` | Validate and print the merged compose config |
| `docker compose down -v` | Stop the stack and **delete volumes** (wipes the database) |

## Accessing the Ignition gateway

The template supports two mutually exclusive access options. Pick whichever fits
your setup by editing `docker-compose.yaml`.

### Option A — external Traefik proxy (default, preferred)

This is the recommended way to reach the gateway. Instead of juggling host
ports, you get a clean hostname like <http://kanoa-dev.localtest.me> that routes
straight to the container. `*.localtest.me` resolves to `127.0.0.1` for everyone
with no `/etc/hosts` edits, so the same URL works on every machine.

The proxy itself lives in a separate repo,
[`kanoa-ai/traefik-proxy`](https://github.com/kanoa-ai/traefik-proxy) a small
Docker Compose stack that runs a single Traefik container. You run it once and it
serves every project that joins its network.

**One-time setup:**

1. Create the shared `proxy` network (the proxy and this stack both attach to
   it):

   ```bash
   docker network create proxy
   ```

2. Clone and start the proxy (leave it running in the background):

   ```bash
   git clone https://github.com/kanoa-ai/traefik-proxy.git
   cd traefik-proxy
   docker compose up -d
   ```

**How this stack plugs in:** the `kanoa` service is already wired for the proxy —
it joins the external `proxy` network and carries these labels in
`docker-compose.yaml`:

```yaml
labels:
  traefik.enable: "true"
  traefik.hostname: "kanoa-dev"   # → http://kanoa-dev.localtest.me
```

With the proxy running, `docker compose up -d` is all you need; the gateway is
reachable at <http://kanoa-dev.localtest.me>.

**Picking your own subdomain:** the `kanoa-dev` part is just the value of the
`traefik.hostname` label on the `kanoa` service in `docker-compose.yaml`. Change
it to anything you like and the gateway moves to `<your-name>.localtest.me`. For
example, setting it to `traefik.hostname: "acme-line1"` makes the gateway
available at <http://acme-line1.localtest.me> after a `docker compose up -d`.

### Option B — direct host port (no Traefik)

If you are not running Traefik, edit `docker-compose.yaml`:

1. Uncomment the `ports` block under the `kanoa` service:

   ```yaml
   ports:
     - 8088:8088
   ```

2. Remove (or comment out) the `- proxy` entry under the `kanoa` service's
   `networks`, the `traefik.*` labels, and the `proxy` network definition at the
   bottom of the file.

The gateway is then reachable at <http://localhost:8088>.

## Application database

You shouldn't use SQL Server's built-in `master` database for application data,
so the stack provisions a dedicated database automatically — no manual setup
required:

- A one-shot **`db-init`** service runs on `docker compose up`. Once the `db` service is
  healthy, it creates the application database (default name `kanoa`) if it
  doesn't already exist, then exits. It's idempotent, so it's safe on every
  startup.
- The `kanoa` gateway waits for `db-init` to finish successfully before starting.
- The Ignition `kanoaCore` connection is pre-configured to point at this database.

### Changing the database name

Set `DB_NAME` in your `.env` (defaults to `kanoa`). If you change it, also update
the Ignition connection's `connectionProps` so the two stay in sync
(`services/ignition/config/resources/core/ignition/database-connection/kanoaCore/config.json`):

```diff
- "connectionProps": "databaseName=kanoa",
+ "connectionProps": "databaseName=<your-db-name>",
```

After changing either, run `docker compose restart`. You can confirm the connection is
**Valid** on the Gateway's **Config → Databases → Connections** page.

## Database access

By default the `db` service is only reachable from within the Compose network.
To connect to SQL Server directly from your host (e.g. with a SQL client),
uncomment the `ports` block under the `db` service:

```yaml
ports:
  - 1433:1433
```

## Local Compose overrides

You can layer machine-specific changes on top of the base `docker-compose.yaml`
without editing it (and without committing your local tweaks). This is the
recommended way to adapt the stack to your own environment.

Overrides work by stacking Compose files via the `COMPOSE_FILE` variable in
`.env`. The files are merged left-to-right, so later files override earlier
ones:

```ini
COMPOSE_FILE=docker-compose.yaml:.local/docker-compose.override.yaml
```

Keep your overrides under `.local/` — it is gitignored, so they stay on your
machine only. An override file lists just the services and fields you want to
change; everything else is inherited from the base file.

### Example: running on macOS (Apple Silicon)

The full SQL Server image (`mcr.microsoft.com/mssql/server`) does not run on
ARM64 Macs. The included `.local/docker-compose.override.yaml` swaps it for
[Azure SQL Edge](https://learn.microsoft.com/azure/azure-sql-edge/), which
supports ARM64:

```yaml
services:
  db:
    image: mcr.microsoft.com/azure-sql-edge:latest
    environment:
      ACCEPT_EULA: "1"
      MSSQL_SA_PASSWORD: "${SA_PASSWORD}"
      MSSQL_PID: Developer
```

> [!NOTE] Azure SQL Edge reads the password from MSSQL_SA_PASSWORD rather
> than SA_PASSWORD. Referencing ${SA_PASSWORD} keeps a single source of truth in your .env.

With the `COMPOSE_FILE` line above set in `.env`, `docker compose up -d` will
automatically apply the override — no extra flags needed. To run without it,
remove the override path from `COMPOSE_FILE` (or unset it to fall back to just
`docker-compose.yaml`).

## MQTT ERP receiving integration (Stage 1)

ERP receiving orders arrive as RECEIVESCHED Rowsets XML over MQTT and MES
publishes completion confirmations back as RECEIVECONF XML. Transport is
Cirrus Link MQTT Engine only (pinned module in `services/third-party-modules/`);
no Paho or other MQTT client library is used. Stage 1 sends **COMP**
confirmations only (spec 011). Stage 2 (spec 013) adds a header-only **STRT**
start confirmation: when an operator starts a `Scheduled`/`Released` order
from the receiving schedule, MES moves it to `In Progress` and, for
`ERP_MQTT`-sourced orders only, publishes exactly one header-only `STRT`
RECEIVECONF (zero item rows) on the same confirmations topic, once-only via
`mqttStrtPending`/`mqttStrtSent` markers with the same loopback-verified
retry discipline as `COMP`. See
[`specs/013-order-start-strt-review/contracts/receiveconf-strt-outbound.md`](specs/013-order-start-strt-review/contracts/receiveconf-strt-outbound.md).

Local development uses the internal-only `mosquitto` Compose service
(`tcp://mosquitto:1883` from the `kanoa` container, auth on, TLS off). The
broker password file is generated at container start from `.env` by
`services/mosquitto/entrypoint.sh`; real credentials live only in the
gitignored `.env` and are never committed. For non-local brokers set
`MQTT_TLS_ENABLED=true` and the broker host/port accordingly.

| Purpose | Env var | Default topic |
| --- | --- | --- |
| Inbound ERP orders (RECEIVESCHED) | `MQTT_TOPIC_ORDERS` | `training-plant/erp/receiving/orders` |
| Outbound confirmations (RECEIVECONF COMP and STRT) | `MQTT_TOPIC_CONFIRMATIONS` | `training-plant/erp/receiving/confirmations` |
| Dead-letter rejected inbound messages | `MQTT_TOPIC_DLQ` | `training-plant/erp/receiving/dlq` |

QoS is 1 for subscribe and publish (`MQTT_QOS`); duplicate QoS 1 deliveries
are handled idempotently (orders upsert by `RcvngOrderNum`; COMP is emitted
once per order via `mqttCompPending`/`mqttCompSent` order metadata). Because
the Cirrus scripting publish call can return success while its client is
disconnected, every publish first probes broker reachability, and COMP is
only marked sent after the payload is observed back on a loopback
subscription to the confirmations topic (see below); unconfirmed publishes
stay pending and are retried with the same `MessageID`.

**Creating a test receiving order (local dev):**

`tools/create-receiving-order.sh <order-number>` publishes the template in
`specs/011-mqtt-erp-receiving/contracts/receivesched-template.xml` to the
orders topic with the order number replaced by the argument:

```bash
./tools/create-receiving-order.sh TST_RCV_000004
```

Use a fresh order number on every run — reusing one logs
`duplicate recognized` instead of creating a new order. All other values
(material, quantity, unit) come from the template file as-is, so adjust the
template copy first if you need different test data. Watch
`podman logs -f training-plant-kanoa-mes_kanoa_1 | grep Inbound` (or
`docker compose logs -f kanoa`) for the `Inbound outcome ... SUCCESS` line.

**Cirrus Engine setup (version-controlled):**

- Server `Chariot SCADA` → `tcp://mosquitto:1883`, server set `Default Set`:
  `services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/server/Chariot SCADA/config.json`
- Custom namespace `ERP Receiving Orders` (raw XML string tag, QoS 1):
  `.../com.cirruslink.mqtt.engine.gateway/custom-namespace/ERP Receiving Orders/config.json`
  mapped to `Default Set` under `.../namespace-server-set/ERP Receiving Orders-Default Set/config.json`.
  With the default topic the payload lands on
  `[MQTT Engine]ERP/Receiving/training-plant/erp/receiving/orders/Orders`
  (root folder + full topic + tag name).
- Custom namespace `ERP Receiving Confirmations` (loopback verification,
  QoS 1, same layout under `ERP/Confirmations/`): subscribes to the
  confirmations topic so published COMP payloads can be observed back before
  `mqttCompSent` is set.
- On the first retry-timer run after Gateway start,
  `custom.erp.mqtt.applyBrokerConfiguration()` applies the broker
  URL/credentials (fixed client ID, persistent session for QoS 1) and both
  namespaces from the Gateway environment via
  `system.cirruslink.engine.updateConfig(...)`, so `.env` stays the credential
  source of truth.

**Gateway hooks (version-controlled Gateway Event Scripts, thin wrappers only):**

Gateway-level tag scripts cannot call project modules, so the hooks are
project Gateway Event Scripts (plain `.py` resources in `kanoaCustomCore`):

- Tag-change on `[MQTT Engine]ERP/Receiving/training-plant/erp/receiving/orders/Orders`
  → `custom.erp.mqtt.handleInboundOrder(newValue.value)`
  (`services/ignition/projects/kanoaCustomCore/ignition/tag-change/ERP Receiving Orders/onTagChange.py`).
- Timer (60s, fixed delay) → `custom.erp.mqtt.retryPendingConfirmations()`
  (`.../ignition/timer/ERP MQTT Confirmations Retry/handleTimerEvent.py`);
  this also applies env broker configuration after each Gateway start.
- Successful close in `custom.ops.receiving.confirmOrderReceipt` calls
  `custom.erp.mqtt.publishCompletionOnce(workOrderId)`; the operator-visible
  result is unchanged.
- Verified start in `custom.ops.receiving.startReceivingOrder` (schedule
  btnConfirm) calls `custom.erp.mqtt.publishStartOnce(workOrderId)` after the
  order reloads as `In Progress`; failure is fail-soft (warning + pending
  retry by the same timer) and never blocks the operator.

All MES reads/writes go through `system.kanoa.*`; inbound line identifiers and
COMP markers are Kanoa production order metadata.

> [!NOTE] Local development runs on 2-hour trial licenses (KanoaMES and
> MQTT Engine). When a trial expires, Kanoa functions start returning
> `Kanoa Ops License Expired` instead of data; the integration now fails
> those calls explicitly rather than misreading them. Restart the trial
> from the Gateway web interface (or activate proper licenses) to continue.

See
[`specs/011-mqtt-erp-receiving/quickstart.md`](specs/011-mqtt-erp-receiving/quickstart.md)
for end-to-end validation and [`specs/011-mqtt-erp-receiving/contracts/`](specs/011-mqtt-erp-receiving/contracts/)
for the inbound/outbound XML and MQTT transport contracts.

### Gateway-rewritten files (local churn)

The running Gateway rewrites some bind-mounted files on every start/config
apply — resource signatures and UUIDs, the Cirrus server config (re-encrypted
password), tag-provider configs, translations, and Perspective session props
(container IP). Those files will show as modified after every restart even
though nothing meaningful changed.

Do not hide them with `skip-worktree` flags: that makes `git status` lie
while branch switches and pulls still block on the real files, and it
silently hides intentional edits. Instead, stop the stack and discard the
churn with plain `git restore` before switching branches, pulling, or
committing:

```bash
git restore -- \
  "services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/custom-namespace/ERP Receiving Confirmations/resource.json" \
  "services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/custom-namespace/ERP Receiving Orders/resource.json" \
  "services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/server/Chariot SCADA/config.json" \
  "services/ignition/config/resources/core/com.cirruslink.mqtt.engine.gateway/server/Chariot SCADA/resource.json" \
  "services/ignition/config/resources/core/ignition/tag-provider/MQTT Engine/config.json" \
  "services/ignition/config/resources/core/ignition/tag-provider/MQTT Engine/resource.json" \
  "services/ignition/config/resources/core/ignition/tag-provider/kanoaMES/config.json" \
  "services/ignition/config/resources/core/ignition/tag-provider/kanoaMES/resource.json" \
  "services/ignition/config/resources/core/ignition/translations/resource.json" \
  "services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/session-props/props.json" \
  "services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/session-props/resource.json" \
  "services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/training/receivingOrdersSchedule/resource.json"
```

If you intentionally changed one of these files (e.g. the Cirrus server URL),
review its diff (`git diff -- <file>`) and commit only the meaningful hunks —
the Gateway will rewrite signatures/UUIDs again on its next start. Stop the
Gateway before committing view edits so embedded dataset
snapshots/thumbnails don’t drift mid-commit.

## Environment variables

| Variable | Description |
| --- | --- |
| `SA_PASSWORD` | SQL Server SA account password (**required**). |
| `DB_NAME` | Application database created on startup (default `kanoa`). |
| `COMPOSE_PROJECT_NAME` | Docker Compose project name. |
| `COMPOSE_FILE` | Compose files to load, including the local override. |
| `MQTT_BROKER_HOST` / `MQTT_BROKER_PORT` | MQTT broker endpoint (local default `mosquitto:1883`). |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | MQTT credentials (**required**, `.env` only — never commit real values). |
| `MQTT_TLS_ENABLED` | `false` for the local broker, `true` for non-local brokers. |
| `MQTT_QOS` | MQTT quality of service (default `1`). |
| `MQTT_SERVER_NAME` | Cirrus MQTT Engine server name (default `Chariot SCADA`). |
| `MQTT_TOPIC_ORDERS` / `MQTT_TOPIC_CONFIRMATIONS` / `MQTT_TOPIC_DLQ` | Stage 1 topics (see MQTT section above). |
| `MQTT_DLQ_ENABLED` / `MQTT_RETRY_INTERVAL_MS` | Dead-letter publishing toggle and COMP retry interval. |

See `.env.example` for the full list and defaults.

## Automated QA (Playwright)

An additive end-to-end QA framework lives in [`ignition-kanoa-qa/`](ignition-kanoa-qa/README.md)
(Playwright + TypeScript): Gateway health checks, Perspective smoke/workflow
suites for `kanoaMES`/`kanoaCustom`/`kanoaTablet`, optional read-only SQL
verification, HTML/JUnit reporting, and a dedicated container runner:

```bash
podman compose --profile qa up qa     # internal network only, no published ports (Docker: `docker compose --profile qa up qa`)
# or on the host:
cd ignition-kanoa-qa && npm ci && npm run test:smoke
```

> ⚠️ Write-capable tests run only against an explicitly authorized test
> environment (registry flag + exact URL + `QA_ALLOW_WRITES=true`). Never run
> them against production. See `ignition-kanoa-qa/README.md` §Safety model.
> A plain `podman compose up -d` / `docker compose up -d` (no `qa` profile) is unchanged.
