import { config as loadDotenv } from 'dotenv';
import { defineConfig, devices } from '@playwright/test';
import { PROJECTS } from './config/projects.js';

// Load ignition-kanoa-qa/.env (gitignored) when present. Real process env
// (CI secrets, shell) always wins because dotenv never overwrites.
loadDotenv({ quiet: true });

const isCI = Boolean(process.env.CI);

/**
 * One Playwright project per registered Perspective project, generated from
 * config/projects.ts — adding a Perspective project needs no edits here.
 * Suite/category selection is via test paths and npm scripts (FR-024).
 */
export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : 2,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit.xml', includeProjectInTestName: true }],
  ],
  outputDir: 'test-results',
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: PROJECTS.map((project) => ({
    name: project.name,
    use: { ...devices['Desktop Chrome'] },
  })),
});
