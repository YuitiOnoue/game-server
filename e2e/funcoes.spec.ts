import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, visibleText } from './helpers';
import { hold, swipe } from './swipe';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test('RF-07: cria, salva, distribui em segredo, vê de novo e mostra todas', async ({ page }) => {
  const names = ['Ana', 'Bia', 'Caio'];
  await openHome(page);
  await createSession(page, 'Noite', names);
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Funções secretas', exact: true }).click();

  // RF-07.1: a configuração é conferida antes de distribuir.
  await button(page, 'Distribuir').click();
  await expect(page.getByText('Dê um nome para cada função.')).toBeVisible();
  await page.getByLabel('Função 1', { exact: true }).fill('Lobisomem');
  await expect(visibleText(page, '2 jogadores ficam com ela.')).toBeVisible();
  await button(page, 'Distribuir').click();
  await expect(page.getByText('Informe a função dos demais jogadores.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Função dos demais jogadores' }).fill('Aldeão');

  // RF-07.4: a lista salva fica marcada.
  await button(page, 'Salvar lista').click();
  await page.getByLabel('Nome da lista').fill('Vila');
  await button(page, 'Salvar').click();
  await expect(page.getByRole('radio', { name: 'Vila' })).toBeChecked();

  // RF-07.3: cada um vê só a sua; recarregar no meio continua do mesmo jogador, escondido.
  await button(page, 'Distribuir').click();
  const roles: string[] = [];
  const role = visibleText(page, /^(Lobisomem|Aldeão)$/);
  for (const name of names) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(role).toHaveCount(0);
    await hold(page);
    roles.push((await role.textContent())!);
    if (name === 'Bia') {
      await page.reload();
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
      await expect(role).toHaveCount(0);
      await page.mouse.up();
      await hold(page);
      await expect(role).toHaveText(roles[1]);
    }
    await page.mouse.up();
    await expect(role).toHaveCount(0);
    await expect(
      visibleText(page, name === 'Caio' ? 'Deslize para começar' : 'Deslize para passar'),
    ).toBeVisible();
    await swipe(page);
  }
  expect([...roles].sort()).toEqual(['Aldeão', 'Aldeão', 'Lobisomem']);

  // RF-07.5: ver de novo.
  await expect(visibleText(page, 'Todos já viram')).toBeVisible();
  await button(page, 'Bia. Ver de novo').click();
  await hold(page);
  await expect(role).toHaveText(roles[1]);
  await page.mouse.up();
  await swipe(page);
  await expect(visibleText(page, 'Todos já viram')).toBeVisible();

  // RF-07.6 e RF-07.7: mostrar todas e voltar com a configuração guardada.
  await button(page, 'Mostrar todas').click();
  await button(page, 'Mostrar').click();
  for (const [i, name] of names.entries()) {
    await expect(page.getByLabel(`${name}: ${roles[i]}`, { exact: true })).toBeVisible();
  }
  await button(page, 'Voltar ao menu').click();
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Funções secretas', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Vila' })).toBeChecked();

  // Encerrar no meio também guarda a configuração.
  await button(page, 'Distribuir').click();
  await button(page, 'Encerrar').click();
  await page
    .getByRole('alert', { name: 'Encerrar a distribuição?' })
    .getByRole('button', { name: 'Encerrar' })
    .click();
  await button(page, 'Excluir lista').click();
  await button(page, 'Excluir').click();
  await expect(page.getByRole('radio', { name: 'Vila' })).toHaveCount(0);
  await expect(page.getByLabel('Função 1', { exact: true })).toHaveValue('Lobisomem');
});
