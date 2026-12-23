import { defineConfig, devices } from '@playwright/test';

const PORT = 8081;
const WEB_PORT = 8082;
const SALA_PORT = 8787;

/**
 * Testes de ponta a ponta na prévia web do app (Expo Router + expo-sqlite web).
 * Cada teste roda num contexto de navegador novo, com o banco local vazio, então os
 * testes podem rodar em paralelo. Dois workers dividem o tempo pela metade; mais que
 * isso disputa CPU com o servidor de desenvolvimento e deixa os testes instáveis.
 * Primeira vez na máquina: `npx playwright install chromium webkit`.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: process.env.CI ? 'on-first-retry' : 'off',
  },
  // Chrome no Android e Safari no iPhone (RF-15.2). Para rodar só um: --project=chromium.
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'] } },
    { name: 'webkit', use: { ...devices['iPhone 15'] } },
  ],
  webServer: [
    {
      command: `npx expo start --web --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      // A prévia conversa com a sala local (RF-14).
      env: {
        CI: '1',
        EXPO_OFFLINE: '1',
        EXPO_PUBLIC_SALA_URL: `http://127.0.0.1:${SALA_PORT}`,
        // O servidor acumula memória a cada teste e, na suíte completa, passa dos 4 GB padrão do Node.
        NODE_OPTIONS: '--max-old-space-size=8192',
      },
    },
    // Versão web exportada, com service worker (RF-15.5): só o e2e/offline.spec.ts usa.
    {
      command: `npm run web:export && npm run web:serve -- ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: { CI: '1', EXPO_OFFLINE: '1' },
    },
    // Sala do modo online (RF-14) no runtime local da Cloudflare: usada pelos testes do modo online.
    {
      command: `node -e "require('fs').mkdirSync('dist',{recursive:true})" && npx wrangler dev --port ${SALA_PORT} --ip 127.0.0.1 --var SEM_LIMITE:1`,
      url: `http://127.0.0.1:${SALA_PORT}/api/sala`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
  ],
});
