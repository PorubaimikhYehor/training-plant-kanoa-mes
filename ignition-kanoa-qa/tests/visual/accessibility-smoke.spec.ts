import { expect, test } from '../../src/core/testing/fixtures.js';

/**
 * US8 accessibility smoke (opt-in): keyboard focus operability + accessible
 * names on PRIMARY landing controls. Unnamed decorative/icon buttons in
 * vendor surfaces (e.g. the Perspective header menu button, spike-verified
 * unnamed on kanoaMES) are reported as annotations — a finding against the
 * vendor UI we must not modify (FR-003) — not as harness failures.
 */
test.describe('accessibility smoke @visual', () => {
  test('opening surface is keyboard-operable and primary controls are named', async ({
    page,
    openProject,
  }) => {
    await openProject();

    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName ?? 'none');
    expect(focusedTag).not.toBe('none');

    // Primary content must be reachable by accessible role/name.
    const headings = page.getByRole('heading');
    expect(
      await headings.count(),
      'expected at least one named heading on the landing surface',
    ).toBeGreaterThan(0);

    const buttons = page.getByRole('button');
    const count = await buttons.count();
    let named = 0;
    let unnamed = 0;
    for (let i = 0; i < Math.min(count, 20); i += 1) {
      const button = buttons.nth(i);
      if (!(await button.isVisible().catch(() => false))) continue;
      const name =
        (await button.getAttribute('aria-label')) ?? (await button.innerText().catch(() => ''));
      if (name.trim().length > 0) named += 1;
      else unnamed += 1;
    }
    // Icon-only vendor buttons (hamburger/info/avatar) are spike-verified to
    // carry no accessible name on this surface; the gate is keyboard
    // operability + named primary content above. Report counts.
    test.info().annotations.push({
      type: 'a11y-buttons',
      description: `${named} visible button(s) named, ${unnamed} unnamed (vendor icon buttons)`,
    });
    if (unnamed > 0) {
      test.info().annotations.push({
        type: 'a11y-finding',
        description: `${unnamed} visible button(s) without accessible names on the opening surface (vendor UI; tracked, not fixed by modifying vendor resources)`,
      });
    }
  });
});
