import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { OFFLINE, ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const radio = (page: Page, name: string) =>
  page.getByRole('radio', { name, exact: true }).filter({ visible: true });
const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true }).filter({ visible: true });
const contributed = 'Quem é mais provável de inventar um jogo no espaço?';

async function join(
  makeContext: NewContext,
  baseURL: string,
  code: string,
  name: string,
  dark: boolean,
) {
  const context = await makeContext({
    baseURL,
    viewport: { width: 320, height: 720 },
    colorScheme: dark ? 'dark' : 'light',
  });
  const page = await context.newPage();
  await page.goto(`/s/${code}`);
  await button(page, name).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  return page;
}

/** QMP-02: cada aparelho escreve; a última pergunta enviada abre a votação. */
async function write(device: Page, text: string) {
  await device.getByRole('textbox', { name: 'Pergunta' }).filter({ visible: true }).fill(text);
  await button(device, 'Enviar pergunta').click();
}

async function vote(device: Page, name: string) {
  await radio(device, name).click();
  await button(device, 'Confirmar voto').click();
}

for (const mode of ['Oculto', 'Aberto'] as const) {
  test(`QMP-01 a QMP-05: resultado ${mode}, contribuição, reconexão, resumo e histórico`, async ({
    page,
    newContext,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await openHome(page);
    await createSession(page, 'Perguntas', ['Ana', 'Bruno', 'Carla']);
    await button(page, OFFLINE).click();
    await expect(radio(page, 'Partida livre')).toBeVisible();
    await expect(radio(page, 'Quem é mais provável?')).toHaveCount(0);
    await page.goBack();
    await openMenuTab(page, 'Sessão');
    await button(page, 'Sala online').click();
    await radio(page, 'Ana').click();
    await button(page, 'Abrir sala').click();
    const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await button(page, ONLINE).click();
    await radio(page, 'Quem é mais provável?').click();
    const bruno = await join(newContext, baseURL!, code, 'Bruno', true);
    await expect(button(page, 'Começar Quem é mais provável?')).toBeDisabled();
    const carla = await join(newContext, baseURL!, code, 'Carla', false);
    await radio(page, mode).click();
    if (mode === 'Aberto') await page.getByRole('checkbox', { name: 'Usar cronômetro' }).click();
    await button(page, 'Começar Quem é mais provável?').click();

    const suggestions = bruno.getByTestId('most-likely-suggestions').getByRole('button');
    await expect(heading(bruno, 'Escreva uma pergunta para o grupo')).toBeVisible();
    await expect(suggestions).toHaveCount(5);
    // O ícone do botão é um caractere da fonte de ícones.
    const suggestion = (await suggestions.first().textContent())!.replace(/^\P{L}+/u, '');
    expect(suggestion).not.toMatch(/^Quem é mais provável/);
    await suggestions.first().click();
    await expect(bruno.getByRole('textbox', { name: 'Pergunta' })).toHaveValue(suggestion);
    await button(bruno, 'Enviar pergunta').click();
    await expect(visibleText(bruno, 'Pergunta enviada. 1 de 3 já escreveram.')).toBeVisible();
    await bruno.reload();
    await expect(heading(bruno, 'Aguarde as outras perguntas')).toBeVisible();
    await button(page, 'Continuar sem esperar').click();
    await page
      .getByRole('alert', { name: 'Continuar sem esperar?' })
      .getByRole('button', { name: 'Continuar', exact: true })
      .click();
    for (const device of [page, bruno, carla]) {
      await expect(heading(device, `Quem é mais provável de ${suggestion}?`)).toBeVisible();
    }
    if (mode === 'Aberto') await expect(bruno.getByLabel(/^Tempo restante:/)).toBeVisible();

    await button(bruno, 'Escrever pergunta').click();
    await expect(visibleText(bruno, 'Quem é mais provável de…')).toBeVisible();
    await bruno.getByRole('textbox', { name: 'Pergunta' }).fill('INVENTAR um jogo no espaço!');
    await button(bruno, 'Enviar pergunta').click();
    await expect(visibleText(bruno, 'Pergunta enviada.')).toBeInViewport();
    await expect(bruno.getByRole('textbox', { name: 'Pergunta' })).toBeVisible();
    await button(bruno, 'Fechar').click();
    await vote(bruno, 'Ana');
    await expect(visibleText(bruno, /Voto confirmado/)).toBeVisible();
    await bruno.reload();
    await expect(visibleText(bruno, /Voto confirmado/)).toBeVisible();
    await expect(button(bruno, 'Confirmar voto')).toHaveCount(0);
    await page.reload();
    await expect(visibleText(page, '1 de 3 já votaram.')).toBeVisible();
    await vote(page, 'Ana');
    await vote(carla, 'Bruno');
    await expect(visibleText(bruno, /Mais votados:/)).toBeVisible();
    if (mode === 'Oculto')
      await expect(visibleText(bruno, /Totais:|Pontuaram:|Placar parcial/)).toHaveCount(0);
    else {
      await expect(heading(bruno, 'Placar parcial')).toBeVisible();
      await expect(visibleText(bruno, /Totais:.*Ana: 2/)).toBeVisible();
    }

    await button(page, 'Próxima pergunta').click();
    await expect(heading(carla, contributed)).toBeVisible();
    await vote(page, 'Carla');
    await vote(bruno, 'Carla');
    await vote(carla, 'Carla');
    await expect(visibleText(page, /Mais votados:/)).toBeVisible();
    await button(page, 'Próxima pergunta').click();
    await write(page, 'perder o crachá');
    await write(bruno, 'dormir no cinema');
    await expect(visibleText(carla, '2 de 3 já escreveram.')).toBeVisible();
    await write(carla, 'adotar um gato');
    await expect(visibleText(bruno, '0 de 3 já votaram.')).toBeVisible();
    await button(page, 'Encerrar partida').click();
    await page
      .getByRole('alert', { name: 'Encerrar partida?' })
      .getByRole('button', { name: 'Encerrar', exact: true })
      .click();
    await expect(heading(bruno, 'Placar final')).toBeVisible();
    await expect(visibleText(bruno, 'Pergunta 1 de 2')).toBeVisible();
    await button(bruno, 'Próxima pergunta').click();
    await expect(heading(bruno, contributed)).toBeVisible();
    const resultCard = bruno.getByTestId('most-likely-result');
    if (mode === 'Oculto') await expect(resultCard.getByText(/Totais:|Pontuaram:/)).toHaveCount(0);
    else await expect(resultCard.getByText(/Totais:.*Carla: 3/)).toBeVisible();
    await expect(
      button(bruno, /Baixar imagem|Compartilhar imagem|Compartilhar texto/),
    ).toBeEnabled();
    await page.getByRole('checkbox', { name: contributed }).click();
    await button(page, 'Salvar selecionadas').click();
    await expect(visibleText(page, 'Perguntas salvas no banco.')).toBeVisible();
    await button(page, 'Voltar ao menu').click();
    await openMenuTab(page, 'Sessão');
    await button(page, 'Histórico de partidas').click();
    const summary = button(page, /Ver resumo da partida/);
    await expect(summary).toHaveCount(1);
    await summary.click();
    await expect(heading(page, 'Placar final')).toBeVisible();
    await expect(button(page, 'Jogar de novo')).toHaveCount(0);
  });
}

test('QMP-02: cria, edita e exclui perguntas próprias no banco', async ({ page, baseURL }) => {
  await openHome(page);
  await createSession(page, 'Banco', ['Ana', 'Bruno', 'Carla']);
  await page.goto(`${baseURL}${new URL(page.url()).pathname}/perguntas-provaveis`);
  await expect(visibleText(page, /ainda não tem perguntas próprias/)).toBeVisible();

  const field = page.getByRole('textbox', { name: 'Pergunta' }).filter({ visible: true });
  await button(page, 'Nova pergunta').click();
  await expect(button(page, 'Criar pergunta')).toBeDisabled();
  await field.fill('PERDER o voo!');
  await button(page, 'Criar pergunta').click();
  await expect(button(page, 'Quem é mais provável de perder o voo?')).toBeVisible();

  await button(page, 'Nova pergunta').click();
  await field.fill('perder o vôo');
  await button(page, 'Criar pergunta').click();
  await expect(visibleText(page, /já existe no banco/)).toBeVisible();
  await field.fill('chegar cedo');
  await button(page, 'Criar pergunta').click();

  await button(page, 'Quem é mais provável de chegar cedo?').click();
  await field.fill('chegar tarde');
  await button(page, 'Salvar').click();
  await expect(button(page, 'Quem é mais provável de chegar tarde?')).toBeVisible();
  await expect(button(page, 'Quem é mais provável de chegar cedo?')).toHaveCount(0);

  await button(page, 'Quem é mais provável de chegar tarde?').click();
  await button(page, 'Excluir pergunta').click();
  await page
    .getByRole('alert', { name: 'Excluir pergunta?' })
    .getByRole('button', { name: 'Excluir', exact: true })
    .click();
  await expect(button(page, 'Quem é mais provável de chegar tarde?')).toHaveCount(0);
  await expect(button(page, 'Quem é mais provável de perder o voo?')).toBeVisible();
});
