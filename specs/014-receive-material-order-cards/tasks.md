# Tasks: Receive Material Order Cards (Proof of Concept)

**Input**: Design documents from `/specs/014-receive-material-order-cards/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: No TDD test tasks — the spec does not request automated tests. Verification is defined in quickstart.md (static JSON/structural checks plus manual Gateway pass per constitution Principle V) and is executed in the US2–US4 checkpoints and the Polish phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

**Path abbreviations** (each is under `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/`):

- `V1` = `variant1/view.json`, `V2` = `variant2/view.json`, `V3` = `variant3/view.json`, `V4` = `variant4/view.json`, `V5` = `variant5/view.json` (each with sibling `resource.json`)
- Production references (read-only, never modified): `training/receiveMaterial/view.json` (call it `RM`), `training/receivingOrdersSchedule/view.json` (call it `SCHED`)

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the five variant view folders and capture the production-untouched baseline

- [X] T001 Create `resource.json` in each of `variant1/`, `variant2/`, `variant3/`, `variant4/`, `variant5/` under `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/testing/receiveMaterialCards/`, mirroring `training/receiveMaterial/resource.json` shape (`scope: "G"`, `version: 1`, `restricted: false`, `overridable: true`, `files: ["view.json"]`); do not list a `thumbnail.png` that does not exist (research R1)
- [X] T002 Record the untouched-production baseline: run `git status --porcelain` on `training/receiveMaterial/` and `training/receivingOrdersSchedule/` under `services/ignition/projects/kanoaCustomCore/com.inductiveautomation.perspective/views/` and confirm no output; repeat after implementation in T026

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Establish in V1 the page shell, the canonical mock order, and the reusable display-binding patterns that every variant copies

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T003 In `variant1/view.json` (V1): build the root `ia.container.flex` (`direction: column`, style classes `kanoa/container kanoa/font/default`, gap/padding per production RM root), title label "Receive Material" with `kanoa/font/titleLarge`, and Back `ia.input.button` (`kanoa/button/outlined`, text "Back", **no action script** — inert per research R7); set `custom.mockOrder` to the canonical mock from data-model.md verbatim — `orderNumber: "REC-2026-00001-RAW-MATERIAL-01"` (exactly 30 chars), `description: "Receiving of raw polymer material grade A for production order REC-2026. Receiving of raw polymer material grade A for production order REC-2026. Receiving of raw polymer material grade A for producti"` (exactly 200 chars), `material: "RAW-MATERIAL-POLYMER-GRADE-A01"` (exactly 30 chars), `dueDate: "2026-12-24"`, `status: "In Progress"`, `statusColor: "#1976D2"`, `targetQty: 12500`, `actualQty: 3750`, `unitName: "kg"`; `remainingQty` is derived in bindings, never stored; validate with `python3 -m json.tool` on V1
- [X] T004 In V1: define the five display binding patterns (inline session-scope script transforms, Jython 2.7, configuration only — no new script modules) exactly as the later variant tasks must copy them: (1) empty/null text → "—"; (2) due date → `MM/dd/yyyy`, null/empty → "Unavailable" (adapt RM's `lblScheduleValue` transform, incl. ISO-string handling); (3) quantity → `system.kanoa.utilities.formatNumber('#,##0.###', value)` + unit suffix, missing target → "Unavailable" (adapt RM's `lblTargetValue` transform); (4) remaining → `max(targetQty − actualQty, 0)` computed from a struct binding over `targetQty`/`actualQty`, formatted as (3); (5) status chip style → `backgroundColor = statusColor`, `color = system.kanoa.utilities.getContrastingColor(statusColor)` with try/except fallback to neutral `--kcSurface`/`--kcOnSurface` presentation (mirror SCHED's `buildElement` chip treatment), missing status name → "—"

**Checkpoint**: Foundation ready — V1 opens showing title, inert Back and the mock order in `custom.mockOrder`; user story implementation can now begin in parallel across variants

---

## Phase 3: User Story 1 - Compare five card designs for the order header (Priority: P1) 🎯 MVP

**Goal**: All five variants exist, open independently, show title + Back + both cards with the identical mock values, and differ visibly only in layout; production page unchanged

**Independent Test**: Open `testing/receiveMaterialCards/variant1`…`variant5` (quickstart Step 2): every variant shows Card 1 then Card 2 with character-identical values, layouts are distinguishable without labels, and `training/receiveMaterial` is untouched

### Implementation for User Story 1

- [X] T005 [US1] In V1: complete the "stacked rows" layout (contracts/variant-views.md variant1): Card 1 then Card 2 full-width, native card styling (`--kcSurface` background, `--kcOutline` 1px border, 12px radius, 16px padding), label-left/value-right rows (label ≈⅓ width) with captions Order Number, Title, Material, Due Date, Status in Card 1 and Target Quantity, Actual Quantity, Remaining Quantity in Card 2, status chip inline in its row; copy `custom.mockOrder` and the T004 binding patterns verbatim; flex wrap enabled, title label `overflowWrap: break-word` + `whiteSpace: normal`, no fixed 30px row clipping; validate with `python3 -m json.tool` on V1
- [X] T006 [P] [US1] In V2: build the "side by side" layout (contracts variant2): cards in a wrapping row (Card 1 left, Card 2 right, stacking when narrow), label-above-value fields inside each card, same native card styling, captions, `custom.mockOrder` and T004 bindings verbatim; title wraps as in T005; validate V2 parses
- [X] T007 [P] [US1] In V3: build the "hero header" layout (contracts variant3): Card 1 = order number headline (`kanoa/font/headlineMedium` or `titleLarge`), title beneath, then Material | Due Date | status chip row; Card 2 = Target/Actual/Remaining as three metric columns (caption above large value), Remaining emphasized; same mock, captions, bindings, card styling and wrapping as T005; validate V3 parses
- [X] T008 [P] [US1] In V4: build the "tiles" layout (contracts variant4): Card 1 label-above-value fields with the status chip in the card's top-right corner; Card 2 = three side-by-side quantity tiles with dividers, Remaining tile emphasized; same mock, captions, bindings, card styling and wrapping as T005; validate V4 parses
- [X] T009 [P] [US1] In V5: build the "compact grid" layout (contracts variant5): Card 1 title full-width first, then Order Number, Material, Due Date, Status in a two-column field grid; Card 2 = three quantities in one row of three columns; same mock, captions, bindings, card styling and wrapping as T005; validate V5 parses

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently — five openable variants, identical values, five distinguishable layouts (MVP candidate: V1 alone through US2/US3 checks)

---

## Phase 4: User Story 2 - Read the order identity card (Priority: P1)

**Goal**: Card 1 is correct in every variant: full 30/200/30 values readable, due date in project format, genuinely colored status with legible contrast and neutral fallbacks, placeholders for missing values

**Independent Test**: Quickstart Step 2 Card-1 checks in all five variants, then Step 4 substitutions on one variant (plus spot-check): `dueDate: null` → "Unavailable"; `status: null` → "—"; `statusColor: null` with `status: "Scheduled"` → neutral chip; empty order number/title/material → "—"

### Implementation for User Story 2

- [X] T010 [P] [US2] In V1 Card 1: verify/fix so that Order Number displays in full at exactly 30 characters ("Order number can contain 30 symbols"), Material in full at exactly 30 characters ("Material can contain 30 symbols"), Title remains fully readable at exactly 200 characters ("Title can contain 200 symbols") by wrapping with no overlap/clipping/horizontal scroll; Due Date shows `12/24/2026` for mock `"2026-12-24"` and "Unavailable" when null; Status chip background is the mock `statusColor` `#1976D2` with contrasting text via `getContrastingColor`, neutral fallback when color/status missing, "—" when status name missing; empty Order Number/Title/Material show "—"
- [X] T011 [P] [US2] In V2 Card 1: apply the same Card-1 correctness pass as T010 (30-char order number/material in full, 200-char title wrapping fully readable, `MM/dd/yyyy`/"Unavailable" due date, `statusColor` chip with contrasting text and neutral fallbacks, "—" placeholders)
- [X] T012 [P] [US2] In V3 Card 1: apply the same Card-1 correctness pass as T010, preserving the hero arrangement (30/200/30 full readability, due-date format/placeholder, colored status chip with fallbacks, "—" placeholders)
- [X] T013 [P] [US2] In V4 Card 1: apply the same Card-1 correctness pass as T010, preserving the top-right status-chip placement (30/200/30 full readability, due-date format/placeholder, chip contrast/fallbacks, "—" placeholders)
- [X] T014 [P] [US2] In V5 Card 1: apply the same Card-1 correctness pass as T010, preserving the compact-grid arrangement (30/200/30 full readability, due-date format/placeholder, colored status chip with fallbacks, "—" placeholders)

**Checkpoint**: At this point, User Story 2 should be fully satisfied in all five variants, independently of US3/US4 polish

---

## Phase 5: User Story 3 - Read the quantities card (Priority: P1)

**Goal**: Card 2 is correct in every variant: target/actual/remaining with unit, remaining always target − actual and never negative, "Unavailable" when target is missing, everything read-only

**Independent Test**: Quickstart Step 2 Card-2 checks in all five variants (`12,500 kg` / `3,750 kg` / `8,750 kg`), then Step 4 substitutions: actual = target → remaining `0 kg`; actual > target → remaining `0 kg`; `targetQty: null` → "Unavailable"

### Implementation for User Story 3

- [X] T015 [P] [US3] In V1 Card 2: verify/fix so Target Quantity shows `12,500 kg`, Actual Quantity (already received) shows `3,750 kg`, Remaining Quantity shows `8,750 kg` — each formatted `#,##0.###` plus `unitName` and captioned; Remaining is derived as `max(targetQty − actualQty, 0)` in the binding (never stored, never negative); missing target shows "Unavailable" for the quantity fields, never a blank/zero/invented value; all three are display labels with no editable input
- [X] T016 [P] [US3] In V2 Card 2: apply the same quantities correctness pass as T015 (formats + unit, derived non-negative remaining, missing-target "Unavailable", read-only)
- [X] T017 [P] [US3] In V3 Card 2: apply the same quantities correctness pass as T015 to the metric-column arrangement (formats + unit, derived non-negative remaining, missing-target "Unavailable", read-only)
- [X] T018 [P] [US3] In V4 Card 2: apply the same quantities correctness pass as T015 to the tile arrangement (formats + unit, derived non-negative remaining, missing-target "Unavailable", read-only)
- [X] T019 [P] [US3] In V5 Card 2: apply the same quantities correctness pass as T015 to the three-column arrangement (formats + unit, derived non-negative remaining, missing-target "Unavailable", read-only)

**Checkpoint**: At this point, User Stories 1–3 should all work — five variants with a correct identity card and a correct quantities card

---

## Phase 6: User Story 4 - Use the variants in Kanoa themes and at every screen width (Priority: P2)

**Goal**: Every variant stays legible in light and dark Kanoa themes and at desktop/tablet/phone widths, stacking instead of squeezing, never scrolling horizontally

**Independent Test**: Quickstart Step 3: dark theme (plus a second layout) and tablet/phone widths for each variant — all fields readable, cards stack, no clipping/overlap/horizontal scroll

### Implementation for User Story 4

- [ ] T020 [P] [US4] In V1: responsive/theme pass — confirm legibility in light and dark themes and at desktop/tablet/phone widths (quickstart Step 3); fix flex basis/wrap/grow/shrink or token usage so rows stack without clipping the 200-character title or forcing horizontal page scroll
- [ ] T021 [P] [US4] In V2: responsive/theme pass as T020, including the side-by-side cards wrapping to stacked on narrow widths
- [ ] T022 [P] [US4] In V3: responsive/theme pass as T020, including the hero field row and metric columns wrapping without clipping
- [ ] T023 [P] [US4] In V4: responsive/theme pass as T020, including the quantity tiles wrapping without clipping and the corner status chip staying legible
- [ ] T024 [P] [US4] In V5: responsive/theme pass as T020, including the two-column grid collapsing without clipping

**Checkpoint**: At this point, all four user stories are satisfied in all five variants

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Full quickstart validation, production-isolation proof, and recording the design decision — affects all stories

- [X] T025 Run quickstart Step 1 static checks from the repo root (json.tool parse of all five `view.json`/`resource.json`; the inline structural check asserting identical `custom.mockOrder` across variants, 30/200/30 lengths, remaining inputs 12500−3750=8750, zero `ia.input.*` in cards except the single Back button) and fix any failure in the owning variant file
- [ ] T026 Repeat the T002 baseline (`git status --porcelain` on `training/receiveMaterial/` and `training/receivingOrdersSchedule/`) and confirm still no output; execute quickstart Steps 2–4 manual Gateway pass per variant (fields/values, themes, widths, edge-case substitutions, inert Back) and record pass/fail per variant in the PR Testing section per constitution Principle V
- [X] T027 Only if a variant was opened in Ignition Designer during T026: commit Designer-generated `thumbnail.png` and its updated `resource.json` `files` list exactly as exported, per variant; never copy another view's thumbnail; if Designer was not used, leave `files: ["view.json"]` unchanged
- [X] T029 Add Perspective page routes for browser access in `services/ignition/projects/kanoaCustom/com.inductiveautomation.perspective/page-config/config.json`: "/testing/receiveMaterialCards/variant1"…"variant5" -> viewPath "testing/receiveMaterialCards/variantN" (existing "/" and "/test" routes untouched; route per browser-access need found via Playwright "View with configured path not found" during T026; filesystem folders remain under views/testing/receiveMaterialCards/ in kanoaCustomCore)
- [X] T030 Gateway runtime fixes found necessary during Playwright verification (T026): bump ephemeral container heap in ignition.conf wrapper.java.maxmemory 1024->4096 (container-only, NOT versioned; MQTT-era heap sizing remains a separate decision) and copy the standard nav/header docks from the "/" route into the five variant page routes in kanoaCustom page-config (T029) so variants render inside the app shell like production pages; evidence screenshots in evidence/ (five variants desktop, variant2 phone, native Asset Overview dashboard blank in training DB)
- [X] T028 Record the design decision (SC-008): **variant4 chosen by requester on 2026-12-21** ("I like variant 4. lets focus there."); remaining variants kept on branch for reference only; production adoption still requires its own feature per FR-019

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational (Phase 2) completion
  - User stories can then proceed in parallel (if staffed: different variant files) or sequentially in priority order (P1 → P2 → P3 → P2-themes)
  - Same-file caution: tasks within one phase touch different variant files and may run in parallel; tasks for the *same* variant file across phases (e.g., T005 → T010 → T015 → T020) must run sequentially in phase order
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories; delivers all five layouts with both cards bound to the canonical mock
- **User Story 2 (P1)**: Depends on US1 for the same files (Card 1 exists from US1); independently testable via quickstart Step 2 Card-1 checks + Step 4 substitutions
- **User Story 3 (P1)**: Depends on US1 for the same files (Card 2 exists from US1); independently testable via quickstart Step 2 Card-2 checks + Step 4 quantity substitutions; can run in parallel with US2 (different cards, same files must be sequenced per variant)
- **User Story 4 (P2)**: Depends on US1–US3 layout/field correctness; independently testable via quickstart Step 3

### Within Each User Story

- No TDD tests were requested; each story's checkpoint uses the quickstart checks named in its Independent Test
- Mock/bindings (Phase 2 patterns) before layouts (US1) before per-card correctness (US2/US3) before responsive polish (US4)
- Story complete before moving to next priority

### Parallel Opportunities

- T001 resource files and later per-variant verification tasks are independent
- Once Foundational completes: T006–T009 (V2–V5 layouts) can run in parallel with each other and with T005 (different files)
- US2 tasks T010–T014 can run in parallel across variants; US3 tasks T015–T019 likewise; US4 tasks T020–T024 likewise
- Different user stories can be worked on in parallel by different team members, sequencing same-file tasks across phases

---

## Parallel Example: User Story 2

```bash
# Launch all Card-1 correctness tasks together (different files):
Task: "In V1 Card 1: verify/fix 30/200/30 readability, MM/dd/yyyy due date, statusColor chip, placeholders (T010)"
Task: "In V2 Card 1: same correctness pass (T011)"
Task: "In V3 Card 1: same correctness pass (T012)"
Task: "In V4 Card 1: same correctness pass (T013)"
Task: "In V5 Card 1: same correctness pass (T014)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1 (T005–T009), or the reduced MVP slice: T005 only (variant1 complete)
4. **STOP and VALIDATE**: Run quickstart Steps 1–2 for the built variant(s)
5. Demo/decide-ready if the reviewer only needs one layout proven; otherwise continue

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 (all five layouts) → Test independently → Demo (MVP!)
3. Add User Story 2 (identity-card correctness ×5) → Test independently → Demo
4. Add User Story 3 (quantities-card correctness ×5) → Test independently → Demo
5. Add User Story 4 (themes/widths ×5) → Test independently → Demo
6. Polish: full quickstart validation + record the winning variant (T028)

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together (one developer owns V1 patterns)
2. Once Foundational is done:
   - Developer A: V1 tasks across phases (T005, T010, T015, T020 — sequenced)
   - Developer B: V2/V3 tasks across phases
   - Developer C: V4/V5 tasks across phases
3. Stories complete and integrate independently — zero shared-file merges by construction

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing — N/A here (no TDD tasks; see header note)
- Commit after each task or logical group; keep the pre-existing unrelated worktree modifications out of commits
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- Canonical mock values, formats and placeholders are quoted verbatim in T003/T010/T015 from data-model.md, spec FR-006…FR-013 and contracts/variant-views.md — do not improvise variants of them during implementation
- Hard constraints throughout: production `training/receiveMaterial` untouched, no `kanoaAPP` edits, no new script modules/style classes, no writes of any kind from any variant