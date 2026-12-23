import { defineConfig, devices } from '@playwright/test';

const WEB_PORT = 8082;
const SALA_PORT = 8787;

/**
 * Testes de ponta a ponta na versão web compilada (`npm run web:export`), a mesma que é publicada.
 * O servidor de desenvolvimento do Expo fica de fora: ele acumula memória a cada teste e caía no
 * fim da suíte.
 * Cada teste roda num contexto de navegador novo, com o banco local vazio, então os
 * testes podem rodar em paralelo. Dois workers dividem o tempo pela metade; mais que
 * isso disputa CPU e deixa os testes instáveis.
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
    baseURL: `http://127.0.0.1:${SALA_PORT}`,
    // O service worker esconde pedidos do page.route; só o e2e/offline.spec.ts o libera.
    serviceWorkers: 'block',
    trace: process.env.CI ? 'on-first-retry' : 'off',
  },
  // Chrome no Android e Safari no iPhone (RF-15.2). Para rodar só um: --project=chromium.
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'] } },
    { name: 'webkit', use: { ...devices['iPhone 15'] } },
  ],
  webServer: [
    // Gera o dist/ que os dois servidores usam; por isso vem primeiro e nunca é reaproveitado, para
    // não testar um build antigo. Nesta porta, só o e2e/offline.spec.ts (RF-15.5).
    {
      command: `npm run web:export && npm run web:serve -- ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { CI: '1', EXPO_OFFLINE: '1' },
    },
    // Página e sala do modo online (RF-14) no runtime local da Cloudflare, no mesmo endereço, como na
    // versão publicada. É onde os testes abrem o app.
    {
      command: `node -e "require('fs').mkdirSync('dist',{recursive:true})" && npx wrangler dev --port ${SALA_PORT} --ip 127.0.0.1 --var SEM_LIMITE:1`,
      url: `http://127.0.0.1:${SALA_PORT}/api/sala`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
  ],
});
