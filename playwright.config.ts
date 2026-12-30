import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 20_000,
  use: { baseURL: 'http://localhost:4387', actionTimeout: 5_000 },
  projects: [
    { name: 'movil', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4387',
    url: 'http://localhost:4387',
    // Nunca reutilizar: podría ser el servidor de otro proyecto.
    reuseExistingServer: false,
  },
});
