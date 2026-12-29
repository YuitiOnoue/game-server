import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, leaveSession, openAppSettings, openHome, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function openBackup(page: Page) {
  await openAppSettings(page);
  await button(page, 'Cópia de segurança').click();
  await expect(visibleText(page, /^Importar substitui todos os dados do app/)).toBeVisible();
}

test.describe('Cópia de segurança (RF-15.9)', () => {
  test('exporta, importa por cima de outros dados e recusa arquivo estranho', async ({
    page,
  }, testInfo) => {
    await openHome(page);
    await createSession(page, 'Truco', ['Ana', 'Bruno']);
    await leaveSession(page);

    // Exportar baixa o arquivo com os dados.
    await openBackup(page);
    const downloadPromise = page.waitForEvent('download');
    await button(page, 'Exportar').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^auxiliar-de-jogos-\d{4}-\d{2}-\d{2}\.json$/);
    const backupPath = testInfo.outputPath('copia.json');
    await download.saveAs(backupPath);
    expect(readFileSync(backupPath, 'utf8')).toContain('"Truco"');
    await expect(visibleText(page, /Cópia salva/)).toBeVisible();

    // Depois da cópia, uma sessão nova que a importação vai apagar.
    await page.goBack();
    await page.goBack();
    await createSession(page, 'Buraco', ['Caio']);
    await leaveSession(page);

    // Arquivo que não é cópia do app: recusado, nada muda.
    await openBackup(page);
    let chooserPromise = page.waitForEvent('filechooser');
    await button(page, 'Importar').click();
    await (
      await chooserPromise
    ).setFiles({ name: 'outro.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await expect(visibleText(page, /não é uma cópia de segurança/)).toBeVisible();

    // Cabeçalho válido, mas sem uma tabela obrigatória da versão.
    const incomplete = JSON.parse(readFileSync(backupPath, 'utf8'));
    delete incomplete.tabelas.players;
    chooserPromise = page.waitForEvent('filechooser');
    await button(page, 'Importar').click();
    await (
      await chooserPromise
    ).setFiles({
      name: 'incompleta.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(incomplete)),
    });
    await expect(visibleText(page, /cópia está danificado/)).toBeVisible();
    await expect(page.getByText('Importar cópia?')).toHaveCount(0);
    await page.goBack();
    await page.goBack();
    await page.getByText('Retomar sessão').click();
    await expect(visibleText(page, 'Buraco')).toBeVisible();
    await page
      .getByRole('button', { name: /Buraco/ })
      .filter({ visible: true })
      .click();
    await leaveSession(page);
    await openBackup(page);

    // Importar pede confirmação e troca todos os dados.
    chooserPromise = page.waitForEvent('filechooser');
    await button(page, 'Importar').click();
    await (
      await chooserPromise
    ).setFiles({
      name: 'copia.json',
      mimeType: 'application/json',
      buffer: readFileSync(backupPath),
    });
    await expect(page.getByText('Importar cópia?')).toBeVisible();
    await expect(page.getByText(/tem 1 sessão\./)).toBeVisible();
    await page.getByRole('button', { name: 'Importar', exact: true }).last().click();

    await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
    await page.getByText('Retomar sessão').click();
    await expect(visibleText(page, 'Truco')).toBeVisible();
    await expect(page.getByText('Buraco')).toHaveCount(0);
  });
});
