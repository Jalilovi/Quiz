import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.js',
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: { executablePath: process.env.QUIZ_CHROMIUM || undefined },
  },
  webServer: {
    command: 'npm run build && node tests/serve-pages.js',
    url: 'http://127.0.0.1:4173/Quiz/',
    timeout: 45_000,
  },
});
