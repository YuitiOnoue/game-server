import { defineConfig, devices } from '@playwright/test';

const PORT = 8081;

/**
 * Testes de ponta a ponta na prévia web do app (Expo Router + expo-sqlite web).
 * Cada teste roda num contexto de navegador novo, com o banco local vazio.
 * Primeira vez na máquina: `npx playwright install chromium`.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'line' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Pixel 7'],
    trace: 'off', // para depurar uma falha: npx playwright test --trace on
  },
  webServer: {
    command: `npx expo start --web --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: { CI: '1', EXPO_OFFLINE: '1' },
  },
});
