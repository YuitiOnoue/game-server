import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';

import { buildErrorReport, MAX_REPORT_BYTES } from '../src/domain/error-report';
import { expect, test } from './fixtures';
import { openAppSettings, openHome } from './helpers';

/** Registro de erros (RNF-13): tela de erro e envio no app, e a lista privada no Worker. */

test.use({ ignoredErrors: [[/falha de teste/, /Failed to load resource/], { scope: 'test' }] });

const API = 'http://127.0.0.1:8787/api/erros';
// A senha vem do playwright.config.ts.
const senha = { Authorization: `Basic ${btoa('yuiti:senha-dos-testes-de-tela')}` };

/** Guarda os envios da página sem deixá-los chegar ao Worker. */
async function capturarEnvios(page: Page): Promise<string[]> {
  const envios: string[] = [];
  await page.route('**/api/erros', async (route) => {
    envios.push(route.request().postData() ?? '');
    await route.fulfill({ status: 204 });
  });
  return envios;
}

/** Erro fora de qualquer tela, como o de um toque ou de um cronômetro. */
async function lancar(page: Page, mensagem: string) {
  await page.evaluate((texto) => {
    setTimeout(() => {
      throw new Error(texto);
    });
  }, mensagem);
}

test('tela que falha mostra o código, envia o erro sem os nomes e volta a funcionar', async ({
  page,
}) => {
  const envios = await capturarEnvios(page);
  await openHome(page);
  await page.evaluate(() => {
    const original = Date.prototype.getMonth;
    Object.assign(window, { consertar: () => (Date.prototype.getMonth = original) });
    Date.prototype.getMonth = () => {
      throw new Error('falha de teste com "Maria"');
    };
  });
  await page.getByRole('button', { name: 'Nova sessão' }).click();

  await expect(page.getByText('Algo deu errado')).toBeVisible();
  const codigo = await page.getByText(/^E-[2-9A-Z]{4}$/).innerText();
  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0]).not.toContain('Maria');
  expect(JSON.parse(envios[0])).toMatchObject({
    code: codigo,
    source: 'tela',
    route: '/sessao/nova',
    message: 'falha de teste com "…"',
    platform: 'web',
  });
  expect(JSON.parse(envios[0]).stack).toMatch(/\.js:\d+:\d+/);

  await page.getByRole('button', { name: 'Tela inicial' }).click();
  await expect(page.getByText('Auxiliar de Jogos', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Nova sessão' }).click();
  await expect(page.getByText('Algo deu errado')).toBeVisible();
  await page.evaluate(() => (window as unknown as { consertar: () => void }).consertar());
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByLabel('Nome do novo jogador')).toBeVisible();
  // O mesmo erro vai uma vez só por abertura.
  expect(envios).toHaveLength(1);
});

test('sem internet, o erro espera e sai quando a rede volta', async ({ page, context }) => {
  const envios = await capturarEnvios(page);
  await openHome(page);
  await context.setOffline(true);
  await lancar(page, 'falha de teste sem rede');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('erros-fila-v1')))
    .toContain('falha de teste sem rede');
  expect(envios).toHaveLength(0);
  await context.setOffline(false);
  await expect.poll(() => envios.length).toBe(1);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('erros-fila-v1'))).toBe('[]');
});

test('desligar o envio nos Ajustes vale depois de reabrir', async ({ page }) => {
  const envios = await capturarEnvios(page);
  await openHome(page);
  await openAppSettings(page);
  const opcao = page.getByRole('checkbox', { name: 'Enviar erros do app' });
  await expect(opcao).toBeChecked();
  await opcao.click();
  await expect(opcao).not.toBeChecked();
  await openHome(page);
  await openAppSettings(page);
  await expect(opcao).not.toBeChecked();
  const erro = page.waitForEvent('pageerror');
  await lancar(page, 'falha de teste desligada');
  await erro;
  expect(await page.evaluate(() => localStorage.getItem('erros-fila-v1'))).toBe('[]');
  expect(envios).toHaveLength(0);
});

test('a lista mostra o arquivo e a linha originais do erro', async ({ page, newContext }) => {
  await openHome(page);
  await page.evaluate(() => {
    Date.prototype.getMonth = () => {
      throw new Error('falha de teste traduzida');
    };
  });
  const enviado = page.waitForResponse('**/api/erros');
  await page.getByRole('button', { name: 'Nova sessão' }).click();
  expect((await enviado).status()).toBe(204);
  const codigo = await page.getByText(/^E-[2-9A-Z]{4}$/).innerText();

  const lista = await (await newContext({ extraHTTPHeaders: senha })).newPage();
  await lista.goto(API);
  const item = lista.locator(`[id="${codigo}"]`);
  await item.locator('summary').click();
  // A linha certa é a do getMonth, lida do próprio arquivo para o teste não envelhecer.
  const linhas = readFileSync('src/domain/session.ts', 'utf8').split('\n');
  const linha = linhas.findIndex((texto) => texto.includes('getMonth')) + 1;
  await expect(item.locator('pre')).toContainText(`src/domain/session.ts:${linha}`);
  await expect(item.locator('pre')).toContainText('src/app/sessao/nova.tsx:');
  await item.getByRole('button', { name: 'Apagar' }).click();
  await expect(item).toHaveCount(0);
});

test.describe('Worker', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'O Worker não depende do navegador.');

  const relato = (mensagem: string) =>
    buildErrorReport(new Error(mensagem), {
      source: 'geral',
      version: '0.1.0',
      platform: 'web',
      route: '/',
      system: '<b>sistema</b>',
      at: Date.now(),
    });
  const enviar = (corpo: string, headers: Record<string, string> = {}) =>
    fetch(API, { method: 'POST', body: corpo, headers });

  test('guarda, soma os repetidos, mostra só com a senha e apaga', async ({ page }) => {
    const erro = relato('falha <script>alert(1)</script> no worker');
    const corpo = JSON.stringify(erro);
    expect((await enviar(corpo)).status).toBe(204);
    expect((await enviar(corpo)).status).toBe(204);

    expect((await fetch(API)).status).toBe(401);
    const errada = { Authorization: `Basic ${btoa('yuiti:outra-senha-qualquer')}` };
    expect((await fetch(API, { headers: errada })).status).toBe(401);

    await page.setExtraHTTPHeaders(senha);
    await page.goto('/api/erros');
    const item = page.locator(`[id="${erro.code}"]`);
    await expect(item).toContainText('falha <script>alert(1)</script> no worker');
    await expect(item).toContainText('2×');
    await item.locator('summary').click();
    await expect(item).toContainText('<b>sistema</b>');
    await item.getByRole('button', { name: 'Apagar' }).click();
    await expect(item).toHaveCount(0);
  });

  test('a lista usa o mapa de cada build de DEV mesmo com a mesma versão', async ({ page }) => {
    const builds = [`dev-${'a'.repeat(40)}`, `dev-${'b'.repeat(40)}`];
    const erros = [];
    for (const [i, build] of builds.entries()) {
      const bundle = `entry-${i}.js`;
      const report = {
        ...relato('falha de teste em dev'),
        stack: `at /_expo/${bundle}:1:1`,
        build,
      };
      expect((await enviar(JSON.stringify(report))).status).toBe(204);
      erros.push({ build, arquivo: `src/build-${i}.tsx` });
      await page.route(`**/mapas/${build}.json`, (route) =>
        route.fulfill({ json: { [bundle]: [[0, `src/build-${i}.tsx`, 'AAAA']] } }),
      );
    }

    await page.setExtraHTTPHeaders(senha);
    await page.goto(API);
    for (const { build, arquivo } of erros) {
      const item = page.locator('details').filter({ hasText: `DEV ${build.slice(4, 11)}` });
      await expect(item).toContainText('v0.1.0');
      await item.locator('summary').click();
      await expect(item.locator('pre')).toContainText(`${arquivo}:1`);
      await item.getByRole('button', { name: 'Apagar' }).click();
    }
  });

  test('recusa spam: outro site, formato errado, tamanho e apagar de fora', async () => {
    const corpo = JSON.stringify(relato('falha recusada'));
    expect((await enviar(corpo, { Origin: 'https://outro.example' })).status).toBe(403);
    expect((await enviar('compre já')).status).toBe(400);
    expect((await enviar('{"message":"compre já"}')).status).toBe(400);
    expect((await enviar('x'.repeat(MAX_REPORT_BYTES + 1))).status).toBe(413);
    const apagar = await fetch(`${API}/apagar`, {
      method: 'POST',
      headers: { ...senha, 'Sec-Fetch-Site': 'cross-site' },
      body: new URLSearchParams({ codigo: 'E-2222' }),
    });
    expect(apagar.status).toBe(403);
  });
});
