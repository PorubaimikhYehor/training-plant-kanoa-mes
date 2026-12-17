# Kanoa traceability — extension point (no specs yet)

Deliberately empty of specs. Before adding coverage here (US5/T038 pattern):

1. Spike the authenticated flow on the running stack: navigation path,
   form fields/labels, validation + success literals, safe cleanup path.
2. Add intent-style page object under `src/pages/kanoa/` citing spike evidence (FR-009).
3. Add factory in `src/core/testing/test-data.ts` (unique QA- ids) if new record kinds appear.
4. Write `@write`-tagged spec calling `writeGuard()` first, asserting business outcomes,
   registering cleanup (mark-only until a safe UI removal is verified).
5. Never invent Kanoa API endpoints, `system.kanoa` functions, or table names (FR-014);
   never modify vendor `kanoaAPP` resources (FR-003).
