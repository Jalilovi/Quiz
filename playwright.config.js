import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.js',
  workers: 1,
  expect: {timeout:10000},
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:43883',
    launchOptions: { executablePath: process.env.QUIZ_CHROMIUM || undefined },
  },
  webServer: {
    command: 'npm run build -- --outDir ../dist-e2e && node tests/serve-pages.js',
    url: 'http://127.0.0.1:43883/Quiz/',
    timeout: 45_000,
  },
});
