import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.js',
  workers: 1,
  expect: {timeout:10000},
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:43883',
    launchOptions: {
      executablePath: process.env.QUIZ_CHROMIUM || undefined,
      // Mock suites serve only the local preview. Unhandled requests cannot hit the V2 stack.
      args: [...(process.env.QUIZ_MOCK_ONLY==='true'?['--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=<-loopback>;127.0.0.1:43883'+(process.env.QUIZ_E2E_STUDIO_ALT==='true'?';127.0.0.1:43884':'')]:[]), ...(process.env.QUIZ_LOBBY_WEBGL_TEST==='true'?['--enable-unsafe-swiftshader']:[])],
    },
  },
  webServer: {
    command: 'npm run build -- --outDir ../dist-e2e && node tests/serve-pages.js',
    url: 'http://127.0.0.1:43883/Quiz/',
    timeout: 120_000,
  },
});
