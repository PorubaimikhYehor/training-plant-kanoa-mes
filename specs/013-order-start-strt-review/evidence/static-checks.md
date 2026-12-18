# Spec 013 — Static guards (T023, rerun 2026-12-18)

| # | Check | Result |
|---|---|---|
| S1 | `python3 -m json.tool` on all six edited view/resource files | OK (×6) |
| S2 | Jython 2.7 compile (container Jython 2.7.4): `custom/ops/receiving/code.py`, `custom/erp/mqtt/code.py` | COMPILE OK ×2 |
| S2b | Dedent-wrapped syntax check of the 22 changed/new view scripts (btnConfirm, RM onStartup/transforms/handler, LOE guards) | 0 failures (pre-existing Perspective top-level-`return` snippets fail raw `compile('exec')` identically on HEAD; not counted) |
| S3 | `git diff` scope | Only the planned files; zero `kanoaAPP`/`KANOA_SCRIPTS` changes; Gateway churn excluded (restored before commit) |
| S4 | COMP equivalence | `evidence/comp-before.xml` byte-identical before/after builder generalization (re-executed under container Jython with fixed inputs); STRT fixture header-only, 0 item rows (`evidence/strt-fixture.xml`) |
| S5 | Gateway logs since boot | No errors from `custom.ops.receiving`/`custom.erp.mqtt`; STRT/COMP retry lines clean; 0 `OutOfMemoryError` in final 30 min window (heap 4096 MB container-local, see tasks.md notes) |

Roundtrip check used for view edits: `json.dumps(indent=2, ensure_ascii=True)`
plus Designer-style masking (`=`→`\u003d`, `'`→`\u0027`, `<`→`\u003c`,
`>`→`\u003e`, `&`→`\u0026`) reproduces the committed files byte-for-byte
when unmodified (verified before editing), so diffs contain only intended lines.
