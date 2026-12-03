const { defineConfig, devices } = require('@playwright/test');

const port = Number(process.env.E2E_PORT) || 3107;

module.exports = defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 1280, height: 800 },
  },
  projects: [
    {
      name: 'fake',
      testIgnore: /live\.spec\.js/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'live',
      testMatch: /live\.spec\.js/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'node index.js',
    env: { PORT: String(port), MAP_API_KEY: '' },
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
  },
});
