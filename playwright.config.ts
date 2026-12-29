import { defineConfig, devices } from '@playwright/test';

// Every run owns fresh local servers; never reuse a developer's connected backend.
const localEnv = {
  NODE_ENV: 'development',
  DOTENV_CONFIG_PATH: '/dev/null',
  DATABASE_URL: '',
  DIRECT_URL: '',
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  SUPABASE_SERVICE_ROLE_KEY: '',
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_ANON_KEY: '',
  VITE_API_BASE_URL: '/api',
  PORT: '3001'
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    video: 'retain-on-failure',
    trace: 'retain-on-failure'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium' } }],
  webServer: [
    {
      command: 'node_modules/.bin/tsx backend/src/index.ts',
      url: 'http://127.0.0.1:3001/api/health',
      env: localEnv,
      reuseExistingServer: false
    },
    {
      // Vite's env loader is disabled too, including .env.local.
      command: 'node scripts/e2e-frontend.mjs',
      url: 'http://127.0.0.1:5173',
      env: localEnv,
      reuseExistingServer: false
    }
  ]
});
