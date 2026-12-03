import { defineConfig, devices } from '@playwright/test'

const publishedUrl = process.env.ELECTROLAB_PUBLISHED_URL

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  reporter: 'list',
  use: {
    baseURL: publishedUrl ?? 'http://127.0.0.1:4173/ElectroLab/',
    launchOptions: { executablePath: process.env.ELECTROLAB_CHROMIUM },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { ...devices['iPad Mini'], defaultBrowserType: 'chromium' } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: publishedUrl ? undefined : {
    command: 'npm run preview -- --base /ElectroLab/ --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173/ElectroLab/',
    reuseExistingServer: false,
  },
})
