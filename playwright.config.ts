import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4175'
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  timeout: 55000,
  expect: { timeout: 12000 },
  use: {
    baseURL,
    channel: process.env.BROWSER_CHANNEL || undefined,
    browserName: 'chromium',
    viewport: { width: 1366, height: 768 },
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4175 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
})
