import { expect, test } from './fixtures';

import { createSession } from './helpers';

/** Mensagem do Safari quando a navegação privada recusa os arquivos do banco (OPFS). */
const SAFARI_ERROR = 'The operation failed for an unknown transient reason (e.g. out of memory).';

/**
 * Versão web sem acesso aos dados salvos (RF-15.13): o app abre com um banco só na memória e
 * avisa que nada fica salvo. No Safari isso acontece na navegação privada; aqui o Chromium
 * recusa o OPFS no worker do banco do mesmo jeito.
 */
test('abre sem salvar quando o navegador recusa os dados (RF-15.13)', async ({
  page,
  browserName,
}) => {
  // No WebKit, interceptar o worker falha ao carregar; lá o teste abaixo usa a recusa de verdade.
  test.skip(browserName === 'webkit', 'O WebKit tem o teste da navegação privada.');
  // O worker do banco é um script à parte: a página não consegue mexer no OPFS dele.
  await page.route(/worker/, async (route) => {
    const response = await route.fetch();
    const refuse = `StorageManager.prototype.getDirectory = () => Promise.reject(new DOMException(${JSON.stringify(SAFARI_ERROR)}, 'UnknownError'));\n`;
    await route.fulfill({ response, body: refuse + (await response.text()) });
  });

  await page.goto('/');
  await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/não deixou abrir os dados salvos/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();

  // O app funciona normalmente, só na memória.
  await createSession(page, 'Mesa da sala', ['Ana']);
});

/**
 * No WebKit, um contexto efêmero do Playwright é como a navegação privada do Safari: o OPFS
 * recusa o banco de verdade. Roda só na Action "Safari (WebKit)".
 */
test('abre sem salvar na navegação privada do Safari (RF-15.13)', async ({
  browser,
  browserName,
}, testInfo) => {
  test.skip(browserName !== 'webkit', 'Só o WebKit recusa o OPFS no contexto efêmero.');
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL } =
    testInfo.project.use;
  const privateContext = await browser.newContext({
    viewport,
    userAgent,
    deviceScaleFactor,
    isMobile,
    hasTouch,
    baseURL,
  });
  const page = await privateContext.newPage();
  await page.goto('/');
  await expect(page.getByText(/não deixou abrir os dados salvos/)).toBeVisible({
    timeout: 60_000,
  });
  await createSession(page, 'Mesa da sala', ['Ana']);
  await privateContext.close();
});
