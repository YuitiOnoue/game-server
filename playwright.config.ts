import { defineConfig, devices } from '@playwright/test';

const WEB_PORT = 8082;
const SALA_PORT = 8787;
const OFFLINE_DIR = 'node_modules/.cache/e2e-offline';
const EXPORT_WEB =
  process.env.E2E_WEB_DEV === '1' ? 'npm run web:export -- --dev' : 'npm run web:export';

/**
 * Testes de ponta a ponta na versão web compilada (`npm run web:export`), a mesma que é publicada.
 * O servidor de desenvolvimento do Expo fica de fora: ele acumula memória a cada teste e caía no
 * fim da suíte.
 * Cada teste roda num contexto de navegador novo, com o banco local vazio, então os
 * testes podem rodar em paralelo. No Chrome os testes mais esperam do que usam CPU, e quatro
 * workers cabem numa máquina de 4 CPUs, como a da CI. O WebKit usa mais CPU: com quatro fica mais
 * lento que com três. Medidas em docs/tempo-playwright.md.
 * Primeira vez na máquina: `npx playwright install chromium webkit`.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 4,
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
    { name: 'webkit', workers: 3, use: { ...devices['iPhone 15'] } },
  ],
  webServer: [
    // Gera o dist/ que o Wrangler serve; por isso vem primeiro e nunca é reaproveitado, para não
    // testar um build antigo. Esta porta serve uma cópia, que só o e2e/offline.spec.ts (RF-15.5) usa:
    // ele altera o sw.js, e mudança no dist/ reinicia o Wrangler no meio dos outros testes.
    {
      command: `${EXPORT_WEB} && node -e "const fs=require('fs');fs.rmSync('${OFFLINE_DIR}',{recursive:true,force:true});fs.cpSync('dist','${OFFLINE_DIR}',{recursive:true})" && npm run web:serve -- ${WEB_PORT} ${OFFLINE_DIR}`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { CI: '1', EXPO_OFFLINE: '1' },
    },
    // Página e sala do modo online (RF-14) no runtime local da Cloudflare, no mesmo endereço, como na
    // versão publicada. É onde os testes abrem o app.
    {
      command: `node -e "require('fs').mkdirSync('dist',{recursive:true})" && npx wrangler dev --port ${SALA_PORT} --ip 127.0.0.1 --var SEM_LIMITE:1 --var CHAVE_ERROS:senha-dos-testes-de-tela`,
      url: `http://127.0.0.1:${SALA_PORT}/api/sala`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
  ],
});
