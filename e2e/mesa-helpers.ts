import type { Page } from '@playwright/test';

import { expect } from './fixtures';
import { OFFLINE, openAppList, openMenuTab, openRules } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

/** RF-21: componentes próprios são montados no editor de presets. */
export async function openTablePreset(page: Page, name: string) {
  await openAppList(page, 'Presets');
  await button(page, 'Novo preset').click();
  await page.getByLabel('Nome do jogo').fill(name);
  await openRules(page);
}

export async function startTablePreset(page: Page, name: string) {
  await button(page, 'Criar preset').click();
  await expect(button(page, name)).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name, exact: true }).click();
  await button(page, 'Começar partida').click();
}
