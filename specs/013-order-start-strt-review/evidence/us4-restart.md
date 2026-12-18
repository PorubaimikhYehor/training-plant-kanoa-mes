# Spec 013 — US4 restart idempotency evidence (V7, 2026-12-18)

Gateway restarted (`gwcmd.sh -r`, user-approved) at ~11:02 local with
STRT sent markers already persisted for orders 3008/3009 in the DB.
Also used to load the LOE canonical-readOnly hardening (see us3-review.md).

Before restart, confirmations-topic capture contained exactly:
`TST_RCV_013A1 ×1`, `TST_RCV_013B1 ×1` (STRT). After restart + timer cycles:

- `STRT retry start pendingStarts=0` / `outcome attempted=0 published=0`
  (new JVM), COMP scan likewise `skipped=6`.
- Topic counts unchanged (no duplicate STRT; no COMP re-send).
- Markers in SQL unchanged.

A second restart after the hardening change (same markers in DB) likewise
produced `pendingStarts=0` and no topic duplicates.
