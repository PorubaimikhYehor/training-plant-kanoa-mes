# Visual regression (opt-in)

Run only via `npm run test:visual`. Never part of smoke/regression/PR gates (FR-028).

## Baselines

- Location: `*-snapshots/` beside `project-visual.spec.ts` (Playwright-managed).
- Generation: `npx playwright test tests/visual --update-snapshots`.
- **Approval**: a maintainer reviews generated PNGs (diff view in `reports/html/`)
  before committing. Never commit baselines generated from an error/login-failure
  surface by accident — check the image actually shows the intended project.
- Threshold: `maxDiffPixelRatio: 0.02` in the spec; raise only with a documented
  reason (dynamic tag values, clocks, trial-license banners).

## Stability rules

- Only spike-verified stable surfaces get baselines (no live dashboards with
  ticking values until masked/stable).
- If the Gateway hostname/theme changes, baselines change — regenerate and
  re-approve rather than loosening thresholds blindly.

## Accessibility smoke

`accessibility-smoke.spec.ts` asserts keyboard focus operability and
accessible names via role locators. It needs no baselines and no extra deps.
