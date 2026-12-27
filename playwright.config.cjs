'use strict';

const { defineConfig, devices } = require('@playwright/test');

const baseURL = process.env.CSCA_TEST_BASE_URL || 'http://127.0.0.1:8766/csca-practice/';
const local = new URL(baseURL).hostname === '127.0.0.1' || new URL(baseURL).hostname === 'localhost';

module.exports = defineConfig({
  testDir: './tests/playwright',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: 'list',
  outputDir: 'test-results/playwright',
  use: {
    baseURL,
    actionTimeout: 8_000,
    navigationTimeout: 15_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'webkit-desktop',
      use: { browserName: 'webkit', viewport: { width: 1365, height: 900 } }
    },
    {
      name: 'webkit-iphone',
      use: { ...devices['iPhone 17'], browserName: 'webkit' }
    }
  ],
  ...(local ? {
    webServer: {
      command: 'python3 tests/pwa-test-server.py --port 8766',
      url: 'http://127.0.0.1:8766/__pwa_test/status',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000
    }
  } : {})
});
