import { defineConfig, devices } from '@playwright/test'

const VIEWPORT = { width: 1280, height: 800 }

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4200',
    viewport: VIEWPORT,
    video: { mode: 'on', size: VIEWPORT },
    trace: 'retain-on-failure',
    launchOptions: {
      // Slows every action down so the recorded video can be followed by eye
      slowMo: 250
    }
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: VIEWPORT }
    }
  ],
  webServer: [
    {
      command: 'npm run dev:api',
      port: 3000,
      reuseExistingServer: true,
      timeout: 60_000
    },
    {
      command: 'npm run dev:admin',
      url: 'http://localhost:4200',
      reuseExistingServer: true,
      timeout: 180_000
    }
  ]
})
