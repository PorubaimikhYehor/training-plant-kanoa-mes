# Spec 013 — US1/US2 live start evidence (2026-12-18)

## Live authenticated-session start of TST_RCV_013B1 (workOrderId 3009) — PASS

Executed in a real authenticated Perspective session (Gateway log `userId=4`,
component `.../flxAction/btnConfirm`, view `training/receivingOrdersSchedule`)
during the verification window on the resumed stack. Gateway log sequence:

```
10:19:54 Start start workOrderId=3009 orderNumber=TST_RCV_013B1 status=Scheduled userId=4
10:19:55 STRT start workOrderId=3009 ... messageId=9bad7a8b-18bb-4485-b602-2accb2e560bb
10:19:57 STRT outcome ... status=SUCCESS
10:19:57 Start outcome ... transitioned=True accessMode=edit strtStatus=SENT status=SUCCESS
10:19:57 Start start workOrderId=3009 ... status=In Progress userId=4      <- second click = resume
10:19:57 Start outcome ... transitioned=False accessMode=edit strtStatus=NONE status=SUCCESS
```

Verified independently after the clicks:

- SQL: 3009 status = `In Progress` (persisted); markers
  `mqttStrtPending` and `mqttStrtSent` both `9bad7a8b-…|1797589195151`.
- MQTT capture (confirmations topic): exactly **one** message for this start —
  `RECEIVECONF`, header `Status=STRT`, `RcvngOrderNum=TST_RCV_013B1`,
  header-only (preserved `_Columns` blocks; full capture retained in session log
  `/tmp/opencode/mqtt_confirmations.log` on the verification machine).
- The immediate second btnConfirm took the resume branch: no second STRT,
  subsequent timer scans `pendingStarts=0`. Double-click/start idempotency proven.

This covers US1 acceptance 1/4 (transition + exactly-once STRT + second-starter
no-op) and US2 acceptance 2 (resume sends nothing) for an ERP order.

## Guest-session limitation (why remaining steps need the authenticated browser)

Playwright guest/View-Only session (no credentialed login path completed: the
multi-step IdP form returns the session to Guest after the username step):
schedule loads and rows select, but `btnConfirm` is not rendered
(`canConfirm=false` for Guest) — programmatic DOM click produced no invocation
(verified: TST_RCV_013A1 remained `Scheduled`, no logs, no markers).
Remaining scenarios V1-on-013A1/V2/V4/V5/V6 therefore run in the authenticated
browser by the user while the agent verifies MQTT/SQL/logs live.

## Static guards (T023, run 2026-12-18)

- S1 JSON parse: OK for all six edited view/resource files (`python3 -m json.tool`).
- S2 compile: both `code.py` modules compile under container Jython 2.7.4;
  all 22 changed/new view scripts compile (dedent-wrapped syntax check; the
  ~124 pre-existing Perspective top-level-`return` snippets fail raw
  `compile('exec')` identically on HEAD — not new failures).
- S3 diff scope: no `kanoaAPP`/`KANOA_SCRIPTS` changes.
- S4 COMP equivalence: builder output byte-identical before/after
  (`comp-before.xml` fixture, T005).
- S5 logs: no errors from `custom.ops.receiving`/`custom.erp.mqtt` since the
  2026-12-18 boot; 0 `OutOfMemoryError` in the 30 min window (heap raised to
  4096 MB in the container layer — see tasks.md Implementation notes).

## Continuation verification (2026-12-18, authenticated Playwright session)

Login solved stepwise (username → CONTINUE → password → CONTINUE; the
NAIVE `getByRole(/log ?in/)` search matches "EXIT LOGIN" — exact-text
CONTINUE click required). Session sits as admin (View Only badge gone).

- **V1 on TST_RCV_013A1 (3008)**: Schedule → In Progress… btnConfirm →
  `transitioned=True strtStatus=SENT`; RM opened editable showing
  `Status In Progress` (screenshot); SQL markers pending==sent
  (`ff2be905…`); second topic STRT. **PASS**
- **V2 on TST_RCV_013C1 (3010, Released/MES)**: transitioned to
  `In Progress`, `strtStatus=SKIPPED_NOT_ERP`; SQL 0 STRT markers;
  topic unchanged after 75 s. **PASS**
- **V4 Closed review**: see us3-review.md (incl. race fix). **PASS**
- **V6 Hold block**: see blocked-and-regression.md. **PASS**
- **V5 broker-down fail-soft + retry**: see us4-retry.md. **PASS**
- **V7 restart**: see us4-restart.md. **PASS**
- **V3 receive→close→COMP**: see us2-resume.md. **PASS**

Known environment caveat (not a feature defect): Perspective project
fetch OOMs at the stock 1024 MB heap on a fresh JVM (reproduced on the
untouched kanoaMES project too); verification used the container-local
4096 MB heap bump documented in tasks.md Implementation notes.
