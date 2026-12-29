import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

import {
  createSession,
  leaveSession,
  openAppSettings,
  refusePersistentStorage,
  visibleText,
} from './helpers';

async function confirmReloadIsGuarded(page: Page) {
  await leaveSession(page);
  const retry = page.getByRole('button', { name: 'Tentar de novo' });
  await retry.click();
  const dialog = page.getByRole('alert', { name: 'Recarregar a página?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Retomar sessão' })).toBeVisible();

  await retry.click();
  const downloadEvent = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Exportar cópia de segurança' }).click();
  const download = await downloadEvent;
  expect(readFileSync(await download.path(), 'utf8')).toContain('Mesa da sala');
  await expect(dialog.getByText(/Cópia salva/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  return download;
}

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
  await refusePersistentStorage(page);

  await page.goto('/');
  await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/não deixou abrir os dados salvos/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();

  // O app funciona normalmente, só na memória.
  await createSession(page, 'Mesa da sala', ['Ana']);
  const download = await confirmReloadIsGuarded(page);

  // Importar em memória volta à tela inicial sem apagar a cópia recém-importada.
  await openAppSettings(page);
  await page.getByRole('button', { name: 'Cópia de segurança', exact: true }).click();
  const chooserEvent = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await (
    await chooserEvent
  ).setFiles({
    name: 'copia.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      readFileSync(await download.path(), 'utf8').replace('Mesa da sala', 'Mesa da cozinha'),
    ),
  });
  await page
    .getByRole('alert', { name: 'Importar cópia?' })
    .getByRole('button', { name: 'Importar' })
    .click();
  await page.getByRole('button', { name: 'Retomar sessão' }).filter({ visible: true }).click();
  await expect(visibleText(page, 'Mesa da cozinha')).toBeVisible();

  const second = await page.context().newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'Usar aqui' }).click();
  await expect(second.getByText(/se estiver usando o app sem salvar/)).toBeVisible();
  await expect(visibleText(page, 'Mesa da cozinha')).toBeVisible();
  await second.close();
});

/**
 * No WebKit, um contexto efêmero do Playwright é como a navegação privada do Safari: o OPFS
 * recusa o banco de verdade. Roda só no projeto webkit.
 */
test('abre sem salvar na navegação privada do Safari (RF-15.13)', async ({
  newContext,
  browserName,
}, testInfo) => {
  test.skip(browserName !== 'webkit', 'Só o WebKit recusa o OPFS no contexto efêmero.');
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL } =
    testInfo.project.use;
  const privateContext = await newContext({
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
  await confirmReloadIsGuarded(page);
});
