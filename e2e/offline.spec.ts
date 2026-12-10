import { readFileSync, writeFileSync } from 'node:fs';

import { expect, test } from './fixtures';
import { createSession } from './helpers';

/**
 * Versão web exportada (`npm run web:export`), servida com os cabeçalhos da Cloudflare na
 * porta 8082 (playwright.config.ts): o service worker só existe nela, não na prévia.
 */
const WEB = 'http://localhost:8082/';
const SW = 'dist/sw.js';

// Os testes mexem no mesmo dist/sw.js: um de cada vez.
test.describe.configure({ mode: 'serial' });

test.describe('Versão web instalável e offline (RF-15.4, RF-15.5, RF-15.8)', () => {
  // O WebKit do Playwright ainda não roda o banco de forma estável (versao-web.md, itens em aberto).
  test.skip(({ browserName }) => browserName !== 'chromium', 'Só no Chromium');

  async function openWeb(page: import('@playwright/test').Page) {
    await page.goto(WEB);
    await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
    // Espera o service worker terminar de guardar os arquivos.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  }

  test('tem manifesto com nome e ícones para instalar', async ({ page }) => {
    await openWeb(page);
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await (await page.request.get(new URL(href!, WEB).href)).json();
    expect(manifest.name).toBe('Auxiliar de Jogos');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toContain('512x512');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });

  test('abre e grava no banco sem internet depois da primeira visita', async ({
    page,
    context,
  }) => {
    await openWeb(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
    expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
    await createSession(page, 'Sem internet', ['Ana', 'Bruno']);
    await context.setOffline(false);
  });

  test('avisa de versão nova e atualiza ao tocar em Atualizar', async ({ page }) => {
    await openWeb(page);
    await page.reload();
    await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Nova versão disponível.')).toHaveCount(0);

    const original = readFileSync(SW, 'utf8');
    try {
      // Simula um build novo: o service worker muda e o navegador baixa a versão nova.
      writeFileSync(SW, original.replace(/const VERSION = "([^"]+)"/, 'const VERSION = "$1-nova"'));
      await page.evaluate(() =>
        navigator.serviceWorker.getRegistration().then((registration) => registration?.update()),
      );
      await expect(page.getByText('Nova versão disponível.')).toBeVisible({ timeout: 30_000 });
      await page.getByRole('button', { name: 'Atualizar' }).click();
      await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
      await expect(page.getByText('Nova versão disponível.')).toHaveCount(0);
      const caches = await page.evaluate(() => window.caches.keys());
      expect(caches).toHaveLength(1);
      expect(caches[0]).toMatch(/-nova$/);
    } finally {
      writeFileSync(SW, original);
    }
  });
});
