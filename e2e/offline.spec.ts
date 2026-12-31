import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, leaveSession, openAppSettings, REFUSE_OPFS, visibleText } from './helpers';

/**
 * Versão web exportada (`npm run web:export`), servida com os cabeçalhos da Cloudflare na
 * porta 8082 (playwright.config.ts): o service worker é bloqueado nos outros testes.
 */
const WEB = 'http://localhost:8082/';
// Cópia do dist/ (playwright.config.ts): alterar o original reinicia o Wrangler no meio dos outros testes.
const SW = 'node_modules/.cache/e2e-offline/sw.js';

const DIST = dirname(SW);

// Os testes mexem no mesmo sw.js: um de cada vez.
test.describe.configure({ mode: 'serial' });

// Os outros testes bloqueiam o service worker (playwright.config.ts).
test.use({ serviceWorkers: 'allow' });

test.describe('Versão web instalável e offline (RF-15.4, RF-15.5, RF-15.8)', () => {
  // O WebKit do Playwright ainda não roda o banco de forma estável (versao-web.md, itens em aberto).
  test.skip(({ browserName }) => browserName !== 'chromium', 'Só no Chromium');

  async function openWeb(page: Page) {
    await page.goto(WEB);
    await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
    // Espera o service worker terminar de guardar os arquivos.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  }

  /** Reabre a página com o OPFS recusado, com dados só na memória (RF-15.13). */
  async function openTemporary(page: Page) {
    await openWeb(page);
    // A próxima visita já é controlada pelo service worker. Simula a recusa de OPFS
    // no script do SQLite dentro do cache, que é de onde essa visita carrega o worker.
    await page.evaluate(async (refuse) => {
      const [cacheName] = await caches.keys();
      const cache = await caches.open(cacheName);
      const worker = (await cache.keys()).find(({ url }) => /\/worker-[\da-f]+\.js$/.test(url));
      if (!worker) throw new Error('Worker do SQLite ausente do cache.');
      const original = await cache.match(worker);
      await cache.put(
        worker,
        new Response(refuse + (await original!.text()), { headers: original!.headers }),
      );
    }, REFUSE_OPFS);
    await page.reload();
    await expect(page.getByText(/não deixou abrir os dados salvos/)).toBeVisible();
  }

  /** Simula um build novo: o service worker muda e o navegador baixa a versão nova. */
  async function publish(page: Page, original: string, suffix: string, removedFile?: string) {
    const next = original.replace(/const VERSION = "([^"]+)"/, `const VERSION = "$1-${suffix}"`);
    writeFileSync(SW, removedFile ? next.replace(`"${removedFile}",`, '') : next);
    await page.evaluate(() =>
      navigator.serviceWorker.getRegistration().then((registration) => registration?.update()),
    );
  }

  const cacheNames = (page: Page) => page.evaluate(() => caches.keys());

  test('busca manual em Novidades identifica a versão atual e uma atualização (RF-15.8)', async ({
    page,
    context,
  }) => {
    await openWeb(page);
    await page.reload();
    await page.getByRole('button', { name: /^Novidades da versão/ }).click();
    const search = page.getByRole('button', { name: 'Buscar atualizações' });
    await search.click();
    await expect(page.getByText('Você está na versão mais recente.')).toBeVisible();
    await context.setOffline(true);
    await search.click();
    await expect(page.getByText('Conecte-se à internet para buscar atualizações.')).toBeVisible();
    await context.setOffline(false);

    const original = readFileSync(SW, 'utf8');
    try {
      writeFileSync(
        SW,
        original.replace(/const VERSION = "([^"]+)"/, 'const VERSION = "$1-manual"'),
      );
      await search.click();
      await expect(page.getByRole('button', { name: 'Atualizar', exact: true })).toBeEnabled({
        timeout: 30_000,
      });

      // Mesmo com a versão anterior pronta, a busca deve baixar a mais recente.
      writeFileSync(
        SW,
        original.replace(/const VERSION = "([^"]+)"/, 'const VERSION = "$1-manual-mais-nova"'),
      );
      await search.click();
      await expect
        .poll(() => cacheNames(page), { timeout: 30_000 })
        .toContainEqual(expect.stringMatching(/-manual-mais-nova$/));
      await expect(search).toBeEnabled();

      // Simula falha da consulta sem remover a atualização já baixada.
      await page.evaluate(() => {
        ServiceWorkerRegistration.prototype.update = () => Promise.reject(new Error('Falha'));
      });
      await search.click();
      await expect(
        page.getByText('Não foi possível buscar atualizações. Tente novamente.'),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Atualizar', exact: true })).toBeVisible();
    } finally {
      writeFileSync(SW, original);
    }
  });

  test('aviso do host fecha no X e expira sem perder a atualização (RF-15.8)', async ({ page }) => {
    await openWeb(page);
    await page.reload();
    const original = readFileSync(SW, 'utf8');
    const banner = page.getByTestId('in-app-notice');
    try {
      await publish(page, original, 'aviso');
      await expect(banner).toBeVisible({ timeout: 30_000 });
      await page.getByRole('button', { name: 'Ajustes', exact: true }).click({ trial: true });
      await banner.getByRole('button', { name: 'Dispensar notificação' }).click();
      await expect(banner).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Atualizar', exact: true })).toBeVisible();

      await publish(page, original, 'aviso-mais-novo');
      await expect(banner).toBeVisible({ timeout: 30_000 });
      await expect(banner).toHaveCount(0, { timeout: 6_000 });
      await expect(page.getByRole('button', { name: 'Atualizar', exact: true })).toBeVisible();
    } finally {
      writeFileSync(SW, original);
    }
  });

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
    await createSession(page, 'Mesa antes da atualização', ['Ana']);
    await page.goto(WEB);
    await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Nova versão disponível.')).toHaveCount(0);

    const original = readFileSync(SW, 'utf8');
    try {
      await publish(page, original, 'nova');
      await expect(page.getByText('Nova versão disponível.')).toBeVisible({ timeout: 30_000 });
      await Promise.all([
        page.waitForEvent('framenavigated', { predicate: (frame) => frame === page.mainFrame() }),
        page.getByRole('button', { name: 'Atualizar', exact: true }).click(),
      ]);
      await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
      await expect(page.getByText('Nova versão disponível.')).toHaveCount(0);
      await page.getByRole('button', { name: 'Retomar sessão' }).click();
      await expect(visibleText(page, 'Mesa antes da atualização')).toBeVisible();
      expect(await cacheNames(page)).toEqual([expect.stringMatching(/-nova$/)]);
    } finally {
      writeFileSync(SW, original);
    }
  });

  test('mantém os dados em memória até a atualização ser confirmada (RF-15.13)', async ({
    page,
    context,
  }) => {
    await openTemporary(page);
    await createSession(page, 'Mesa temporária', ['Ana']);
    await leaveSession(page);

    const original = readFileSync(SW, 'utf8');
    const oldBackupChunk = original.match(/"([^"]*\/copia-de-seguranca-[a-f0-9]+\.js)"/)?.[1];
    if (!oldBackupChunk) throw new Error('Tela de cópia de segurança ausente do build.');
    const oldFile = join(DIST, oldBackupChunk);
    try {
      // Uma nova versão pode trocar o JS da tela de cópia; o arquivo anterior sai do endereço.
      renameSync(oldFile, `${oldFile}.fora`);
      await publish(page, original, 'outra-aba', oldBackupChunk);
      const update = page.getByRole('button', { name: 'Atualizar', exact: true });
      await update.click({ timeout: 30_000 });
      const dialog = page.getByRole('alert', { name: 'Atualizar o app?' });
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Cancelar' }).click();

      // Ativar o worker fora do aviso equivale ao clique em Atualizar em outra aba.
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        const activated = new Promise<void>((resolve) =>
          navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
            once: true,
          }),
        );
        registration?.waiting?.postMessage('atualizar');
        await activated;
      });
      // A limpeza dos caches só termina quando a versão nova fica ativa.
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
        .toBe('activated');
      await expect(update).toBeVisible();
      await expect(page.getByRole('button', { name: 'Retomar sessão' })).toBeVisible();
      await context.setOffline(true);
      // A tela ainda não tinha sido aberta, e só a versão anterior tem o arquivo dela (RF-15.8).
      await openAppSettings(page);
      await page.getByRole('button', { name: 'Cópia de segurança', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Exportar', exact: true })).toBeVisible();
      await page.goBack();
      await page.goBack();

      await update.click();
      const downloadEvent = page.waitForEvent('download');
      await dialog.getByRole('button', { name: 'Exportar cópia de segurança' }).click();
      const download = await downloadEvent;
      expect(readFileSync(await download.path(), 'utf8')).toContain('Mesa temporária');
      await expect(dialog.getByText(/Cópia salva/)).toBeVisible();
      await context.setOffline(false);

      await Promise.all([
        page.waitForEvent('framenavigated', { predicate: (frame) => frame === page.mainFrame() }),
        dialog.getByRole('button', { name: 'Atualizar e apagar' }).click(),
      ]);
      await expect(page.getByText('Nova sessão')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Retomar sessão' })).toHaveCount(0);

      // Sem a aba temporária, a atualização seguinte apaga os arquivos que tinham ficado.
      expect(await cacheNames(page)).toHaveLength(2);
      await publish(page, original, 'seguinte', oldBackupChunk);
      await update.click({ timeout: 30_000 });
      await expect
        .poll(() => cacheNames(page).catch(() => []))
        .toEqual([expect.stringMatching(/-seguinte$/)]);
      await expect(page.getByText('Nova sessão')).toBeVisible();
    } finally {
      writeFileSync(SW, original);
      if (existsSync(`${oldFile}.fora`)) renameSync(`${oldFile}.fora`, oldFile);
    }
  });

  test('atualizar pela própria aba temporária não guarda a versão anterior (RF-15.8)', async ({
    page,
  }) => {
    await openTemporary(page);
    const original = readFileSync(SW, 'utf8');
    try {
      await publish(page, original, 'propria-aba');
      await page.getByRole('button', { name: 'Atualizar', exact: true }).click({ timeout: 30_000 });
      await Promise.all([
        page.waitForEvent('framenavigated', { predicate: (frame) => frame === page.mainFrame() }),
        page.getByRole('button', { name: 'Atualizar e apagar' }).click(),
      ]);
      await expect(page.getByText('Nova sessão')).toBeVisible();
      expect(await cacheNames(page)).toEqual([expect.stringMatching(/-propria-aba$/)]);
    } finally {
      writeFileSync(SW, original);
    }
  });

  /** Convidado numa sala simulada: esta porta não tem o Worker. `tela` manda uma tela do host. */
  async function openGuest(page: Page) {
    let connections = 0;
    let screen: Record<string, unknown> = { tela: 'espera', nome: 'Bia' };
    let send = () => {};
    await page.routeWebSocket(/\/api\/sala\//, (ws) => {
      connections++;
      send = () => ws.send(JSON.stringify({ t: 'dados', dados: screen }));
      ws.onMessage((message) => {
        if (!String(message).includes('ola-convidado')) return;
        ws.send(JSON.stringify({ t: 'pronto-convidado', aparelho: 'a'.repeat(12), host: true }));
        send();
      });
    });
    await page.goto(`${WEB}s/ABCDE`);
    await expect(page.getByText('Aguardando o host')).toBeVisible({ timeout: 60_000 });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    // Só a página que abre do cache conta como versão anterior.
    await page.reload();
    await expect(page.getByText('Aguardando o host')).toBeVisible();
    return {
      connections: () => connections,
      tela: (next: Record<string, unknown>) => {
        screen = next;
        send();
      },
    };
  }

  const waitingWorker = (page: Page) =>
    page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
  const FUTURE = { tela: 'jogo-do-futuro', nome: 'Bia' };
  const OUTDATED = 'Esta página está desatualizada';

  test('o convidado escolhe atualizar na espera, nunca no meio do jogo (RF-15.8)', async ({
    page,
  }) => {
    const sala = await openGuest(page);
    const original = readFileSync(SW, 'utf8');
    try {
      // Com um nome sendo digitado ou um jogo na tela, a versão nova espera.
      sala.tela({ tela: 'nome', jogadores: [] });
      await page.getByLabel('Seu nome').fill('Bi');
      const before = sala.connections();
      await publish(page, original, 'convidado');
      await expect.poll(() => waitingWorker(page), { timeout: 30_000 }).toBe(true);
      await expect(page.getByLabel('Seu nome')).toHaveValue('Bi');
      sala.tela({ tela: 'campainha', nome: 'Bia', rodada: 1, ordem: [], posicao: null });
      await expect(page.getByLabel('Seu nome')).toHaveCount(0);
      await page.waitForTimeout(1_000);
      expect(sala.connections()).toBe(before);

      sala.tela({ tela: 'espera', nome: 'Bia' });
      await expect(page.getByText('Nova versão disponível!')).toBeVisible();
      await expect(page.getByText('Nova versão disponível!')).toHaveCount(0, { timeout: 6_000 });
      expect(sala.connections()).toBe(before);
      await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
      await expect.poll(sala.connections, { timeout: 30_000 }).toBeGreaterThan(before);
      await expect
        .poll(() => cacheNames(page).catch(() => []))
        .toEqual([expect.stringMatching(/-convidado$/)]);
    } finally {
      writeFileSync(SW, original);
    }
  });

  test('atividade em outra aba protege contra atualização opcional (RF-15.8)', async ({
    page,
    context,
  }) => {
    const host = await context.newPage();
    await openWeb(host);
    await createSession(host, 'Mesa protegida', ['Ana']);
    const hostUrl = host.url();
    const sala = await openGuest(page);
    const original = readFileSync(SW, 'utf8');
    try {
      await expect
        .poll(() =>
          host.evaluate(async () =>
            (await navigator.locks.query()).held?.some(
              (lock) => lock.name === 'auxiliar-de-jogos:ativar-atualizacao',
            ),
          ),
        )
        .toBe(true);
      await publish(page, original, 'protegida');
      const update = page.getByRole('button', { name: 'Atualizar', exact: true });
      await update.click({ timeout: 30_000 });
      await expect(page.getByText(/Feche as outras abas do app/)).toBeVisible();
      expect(host.url()).toBe(hostUrl);
      expect(await waitingWorker(page)).toBe(true);
      const before = sala.connections();
      await host.close();
      await update.click();
      await expect.poll(sala.connections, { timeout: 30_000 }).toBeGreaterThan(before);
    } finally {
      writeFileSync(SW, original);
    }
  });

  test('o convidado que entra com Enter pode atualizar na espera (RF-15.8)', async ({ page }) => {
    const sala = await openGuest(page);
    const original = readFileSync(SW, 'utf8');
    try {
      sala.tela({ tela: 'nome', jogadores: [] });
      const name = page.getByLabel('Seu nome');
      const update = page.getByRole('button', { name: 'Atualizar', exact: true });
      await publish(page, original, 'enter');
      await expect(update).toBeVisible({ timeout: 30_000 });
      await name.fill('Bia');
      await expect(update).toHaveCount(0);
      // O campo sai da tela ainda com o foco, como ao enviar pelo teclado.
      sala.tela({ tela: 'espera', nome: 'Bia' });
      await expect(name).toHaveCount(0);
      await expect(update).toBeVisible();
    } finally {
      writeFileSync(SW, original);
    }
  });

  test('o aviso na lista de sessões atualiza com um toque (RF-15.8)', async ({ page }) => {
    await openWeb(page);
    // Só a página que abre do cache conta como versão anterior.
    await page.reload();
    await createSession(page, 'Mesa da lista', ['Ana']);
    await leaveSession(page);
    await page.getByRole('button', { name: 'Retomar sessão' }).click();
    await expect(visibleText(page, 'Mesa da lista')).toBeVisible();
    const original = readFileSync(SW, 'utf8');
    try {
      await publish(page, original, 'lista');
      await page.getByRole('button', { name: 'Atualizar pelo aviso' }).click({ timeout: 30_000 });
      await expect
        .poll(() => cacheNames(page).catch(() => []), { timeout: 30_000 })
        .toEqual([expect.stringMatching(/-lista$/)]);
    } finally {
      writeFileSync(SW, original);
    }
  });

  test('com o app aberto em outra aba, o convidado escolhe quando atualizar (RF-14.18)', async ({
    page,
    context,
  }) => {
    const host = await context.newPage();
    await openWeb(host);
    const sala = await openGuest(page);
    const original = readFileSync(SW, 'utf8');
    try {
      await publish(page, original, 'outra');
      await expect.poll(() => waitingWorker(page), { timeout: 30_000 }).toBe(true);
      sala.tela(FUTURE);
      await expect(page.getByText(OUTDATED)).toBeVisible();
      await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
      await expect
        .poll(() => cacheNames(page).catch(() => []))
        .toEqual([expect.stringMatching(/-outra$/)]);
    } finally {
      writeFileSync(SW, original);
    }
  });
});
