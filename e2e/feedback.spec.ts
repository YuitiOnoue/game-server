import { MAX_REPORT_BYTES } from '../src/domain/error-report';
import { expect, test } from './fixtures';
import { openAppSettings, openHome } from './helpers';

/** Enviar feedback (RF-20): a tela no app e a lista privada no Worker. */

const API = 'http://127.0.0.1:8787/api/feedback';
// A senha vem do playwright.config.ts.
const senha = { Authorization: `Basic ${btoa('yuiti:senha-dos-testes-de-tela')}` };

test('abre pelos Ajustes, envia, e a mensagem aparece na lista com senha', async ({
  page,
  newContext,
}, testInfo) => {
  // O Worker é o mesmo para todos os testes: o texto precisa ser só deste.
  const marca = `${testInfo.project.name}-${Date.now()}`;
  await openHome(page);
  await openAppSettings(page);
  await page.getByRole('button', { name: 'Enviar feedback' }).click();
  const enviar = page.getByRole('button', { name: 'Enviar', exact: true });
  await expect(enviar).toBeDisabled();
  await page.getByLabel('Sua mensagem').fill(`Falta <b>truco</b>\n${marca}`);
  await page.getByLabel('Contato (opcional)').fill('ana@exemplo.com');
  await enviar.click();
  await expect(page.getByText('Feedback enviado. Obrigado!')).toBeVisible();

  const lista = await (await newContext({ extraHTTPHeaders: senha })).newPage();
  await lista.goto(API);
  const item = lista.locator('article').filter({ hasText: marca });
  await expect(item).toContainText('Falta <b>truco</b>');
  await expect(item).toContainText('ana@exemplo.com');
  await item.getByRole('button', { name: 'Apagar' }).click();
  await expect(lista.getByRole('heading', { name: 'Feedback' })).toBeVisible();
  await expect(item).toHaveCount(0);

  // Depois de enviado, sai sem perguntar nada.
  await page.getByRole('button', { name: 'Tela inicial' }).click();
  await expect(page.getByRole('button', { name: 'Nova sessão' })).toBeVisible();
});

test.describe('sem conseguir enviar', () => {
  test.use({ ignoredErrors: [[/Failed to load resource/], { scope: 'test' }] });

  test('avisa, guarda o texto na tela e pergunta antes de sair', async ({ page }) => {
    let status = 429;
    await page.route('**/api/feedback', (route) => route.fulfill({ status }));
    await openHome(page);
    await openAppSettings(page);
    await page.getByRole('button', { name: 'Enviar feedback' }).click();
    const mensagem = page.getByLabel('Sua mensagem');
    await mensagem.fill('Gostei do Stop');
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('mensagens demais');
    status = 503;
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Confira a internet');
    await expect(mensagem).toHaveValue('Gostei do Stop');

    await page.goBack();
    await expect(page.getByText('Descartar alterações?')).toBeVisible();
    await page.getByRole('button', { name: 'Descartar' }).click();
    await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
  });
});

test.describe('Worker', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'O Worker não depende do navegador.');

  test('recusa spam e só mostra e apaga com a senha', async () => {
    const corpo = JSON.stringify({
      text: 'oi',
      contact: '',
      version: '0.1.0',
      platform: 'web',
      system: '',
    });
    const enviar = (body: string, headers: Record<string, string> = {}) =>
      fetch(API, { method: 'POST', body, headers });
    expect((await enviar(corpo, { Origin: 'https://outro.example' })).status).toBe(403);
    expect((await enviar('compre já')).status).toBe(400);
    expect((await enviar('{"text":"compre já"}')).status).toBe(400);
    expect((await enviar('x'.repeat(MAX_REPORT_BYTES + 1))).status).toBe(413);

    expect((await fetch(API)).status).toBe(401);
    const apagar = (headers: Record<string, string>) =>
      fetch(`${API}/apagar`, {
        method: 'POST',
        headers,
        body: new URLSearchParams({ codigo: '1' }),
      });
    expect((await apagar({ 'Sec-Fetch-Site': 'same-origin' })).status).toBe(401);
    expect((await apagar({ ...senha, 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
  });
});
