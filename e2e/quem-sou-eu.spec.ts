import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, openMenuTab, visibleText, undoMove } from './helpers';

import { hold, swipe } from './swipe';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

const vezDe = (page: Page, name: string) =>
  expect(
    page.getByLabel(`Vez de ${name}`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();

/** O jogo começa pela Nova partida, como opção do seletor "Jogo" (QSE-01.1). */
async function openQse(page: Page) {
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
}

test('Quem sou eu? com personagens escritos pelos jogadores, até o fim', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);

  await openQse(page);
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await page.getByRole('radio', { name: 'Ordem da sala' }).click();
  await button(page, 'Começar Quem sou eu?').click();

  // QSE-02: cada um escreve o personagem do seguinte.
  for (const [writer, target, character, escolhido] of [
    ['Ana', 'Bia', 'Shrek', null],
    ['Bia', 'Caio', 'Saci', null],
    ['Caio', 'Ana', 'Batman', 'Bia: Shrek'],
  ] as const) {
    await expect(visibleText(page, `Escolha em segredo. ${target}, nada de espiar!`)).toBeVisible();
    await expect(page.getByRole('heading', { name: writer, exact: true })).toBeVisible();
    await expect(button(page, 'Encerrar')).toBeVisible();
    await swipe(page);
    const campo = page.getByLabel(`Quem ${target} vai ser?`);
    await expect(campo).toHaveAttribute('placeholder', 'Pessoa real ou personagem');
    // QSE-02.3: vê os já escolhidos sem segurar nada, com o próprio escondido.
    await expect(page.getByLabel(`${writer}: escondido`)).toBeVisible();
    if (escolhido) await expect(page.getByLabel(escolhido)).toBeVisible();
    else await expect(page.getByText('Shrek')).toHaveCount(0);
    await campo.fill(character);
    // Quem escreve em segredo não encerra: o ícone sai do topo.
    await expect(button(page, 'Encerrar')).toHaveCount(0);
    await button(page, 'Salvar personagem').click();
    await expect(page.getByText('Já escolhidos')).toHaveCount(0);
  }

  // QSE-03: a mesa vê o personagem de cada um.
  for (const [name, character, next] of [
    ['Ana', 'Batman', 'Deslize para o próximo'],
    ['Bia', 'Shrek', 'Deslize para o próximo'],
    ['Caio', 'Saci', 'Deslize para começar o jogo'],
  ]) {
    await expect(page.getByRole('heading', { name: `${name}, não olhe!` })).toBeVisible();
    await expect(page.getByLabel(next, { exact: true })).toBeVisible();
    // Só passa depois de mostrar à mesa.
    await swipe(page);
    await expect(page.getByRole('heading', { name: `${name}, não olhe!` })).toBeVisible();
    await hold(page);
    await expect(visibleText(page, character)).toBeVisible();
    await page.mouse.up();
    await expect(visibleText(page, character)).toHaveCount(0);
    await swipe(page);
  }

  // QSE-04.9: os outros jogadores começam recolhidos, sem repetir quem está na vez.
  await vezDe(page, 'Ana');
  const verBia = button(page, 'Segure para ver o personagem de Bia');
  const verCaio = button(page, 'Segure para ver o personagem de Caio');
  await expect(verBia).toHaveCount(0);
  await button(page, 'Exibir outros jogadores').click();
  await expect(verCaio).toBeVisible();
  await expect(button(page, 'Segure para ver o personagem de Ana')).toHaveCount(0);
  await expect(visibleText(page, 'Shrek')).toHaveCount(0);
  // Segurar uma linha mostra só aquele personagem, e soltar esconde de novo.
  await verBia.hover();
  await page.mouse.down();
  await expect(visibleText(page, 'Shrek')).toBeVisible();
  await expect(visibleText(page, 'Saci')).toHaveCount(0);
  await expect(visibleText(page, 'Batman')).toHaveCount(0);
  await page.mouse.up();
  await expect(visibleText(page, 'Shrek')).toHaveCount(0);
  await expect(visibleText(page, 'Próximo:')).toBeVisible();
  // QSE-04.10: a primeira vez espera "Começar"; passar a vez já começa o tempo da seguinte.
  await expect(button(page, 'Começar')).toBeVisible();
  await button(page, 'Passar a vez após “não”').click();
  await vezDe(page, 'Bia');
  await expect(button(page, 'Pausar')).toBeVisible();
  // A lista continua aberta, agora sem Bia.
  await expect(verCaio).toBeVisible();
  await expect(verBia).toHaveCount(0);
  await button(page, 'Esconder outros jogadores').click();
  await expect(verCaio).toHaveCount(0);
  await button(page, 'Errou').click();
  await vezDe(page, 'Caio');
  await button(page, 'Acertou').click();
  await vezDe(page, 'Ana');

  // Desfazer volta o acerto de Caio (QSE-06.2).
  await undoMove(page, 'Desfazer acerto');
  await vezDe(page, 'Caio');
  await expect(button(page, 'Começar')).toBeVisible();
  await button(page, 'Acertou').click();

  // O jogo fica salvo ao sair e voltar (QSE-06.1).
  await page.goBack();
  await button(page, 'Continuar Quem sou eu?').click();
  await vezDe(page, 'Ana');

  // Pela Nova partida, também continua o que está em andamento (QSE-01.1).
  await page.goBack();
  await openQse(page);
  await expect(page.getByRole('checkbox', { name: 'Usar timer por vez' })).toHaveCount(0);
  await button(page, 'Continuar Quem sou eu?').click();
  await vezDe(page, 'Ana');
  await button(page, 'Acertou').click();

  // QSE-05: sobrou Bia, que perde.
  await expect(visibleText(page, 'Bia perdeu! Era Shrek.')).toBeVisible();
  // Acabou: o ícone de encerrar sai do topo, e o de desfazer continua lá, com confirmação.
  await expect(button(page, 'Encerrar')).toHaveCount(0);
  await expect(button(page, 'Desfazer')).toHaveCount(0);
  await undoMove(page, 'Desfazer acerto');
  await vezDe(page, 'Ana');
  await expect(button(page, 'Encerrar')).toBeVisible();
  await button(page, 'Acertou').click();
  await expect(visibleText(page, 'Bia perdeu! Era Shrek.')).toBeVisible();
  await expect(page.getByLabel(/^1º Caio, Saci, Rodada 1 · \d+:\d\d$/)).toBeVisible();
  await expect(page.getByLabel(/^2º Ana, Batman, Rodada 2 · \d+:\d\d$/)).toBeVisible();
  await expect(page.getByLabel('3º Bia, Shrek', { exact: true })).toBeVisible();

  // QSE-05.2: "Jogar de novo" volta para a escolha dos personagens.
  await button(page, 'Jogar de novo').click();
  await expect(button(page, 'Começar Quem sou eu?')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Ordem da sala' })).toBeChecked();
  await page.goBack();
  await expect(button(page, OFFLINE)).toBeVisible();
  await expect(button(page, 'Continuar Quem sou eu?')).toHaveCount(0);

  // QSE-05.4: a colocação fica no histórico da sessão.
  await openMenuTab(page, 'Sessão');
  await button(page, 'Histórico de partidas').click();
  await expect(
    page.getByLabel('Caio venceu', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(
    page
      .getByLabel('1º Caio (Saci) · 2º Ana (Batman) · 3º Bia (Shrek)', { exact: true })
      .filter({ visible: true }),
  ).toBeVisible();
});

test('Quem sou eu? com personagens do dicionário e encerrar', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia']);

  await openQse(page);
  // QSE-01.2: "Escritos pelo grupo" vem marcado.
  await expect(page.getByRole('radio', { name: 'Escritos pelo grupo' })).toBeChecked();
  await page.getByRole('radio', { name: 'Dicionário', exact: true }).click();
  await expect(page.getByRole('radiogroup', { name: 'Para quem você escreve' })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Personagens', exact: true })).toBeChecked();
  // QSE-01.4: vem ligado, com 1 min, e o tempo é editável.
  await expect(page.getByRole('checkbox', { name: 'Usar timer por vez' })).toBeChecked();
  await expect(visibleText(page, '1:00')).toBeVisible();
  await button(page, 'Aumentar tempo de cada vez').click();
  await expect(visibleText(page, '1:30')).toBeVisible();
  await button(page, 'Começar Quem sou eu?').click();

  for (const name of ['Ana', 'Bia']) {
    await expect(page.getByRole('heading', { name: `${name}, não olhe!` })).toBeVisible();
    await hold(page);
    await page.mouse.up();
    await swipe(page);
  }
  await vezDe(page, 'Ana');
  // QSE-01.4: o timer da vez espera "Começar".
  await expect(button(page, 'Começar')).toBeVisible();
  await expect(visibleText(page, '1:30')).toBeVisible();

  await button(page, 'Encerrar').click();
  await page.getByRole('button', { name: 'Encerrar', exact: true }).last().click();
  await expect(button(page, OFFLINE)).toBeVisible();
  await expect(button(page, 'Continuar Quem sou eu?')).toHaveCount(0);
});

test('Quem sou eu? esconde o que está sendo escrito ao minimizar o app (QSE-02.2)', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia']);
  await openQse(page);
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await expect(page.getByRole('radio', { name: 'Surpresa' })).toBeChecked();
  await button(page, 'Começar Quem sou eu?').click();

  await swipe(page);
  const campo = page.getByRole('textbox', { name: 'Qual personagem você escolhe?' });
  await campo.fill('Shrek');
  await expect(page.getByText('Já escolhidos')).toHaveCount(0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(campo).toHaveCount(0);
  await expect(visibleText(page, 'Escolha em segredo.')).toBeVisible();

  // Deslizar de novo volta com o texto.
  await swipe(page);
  await expect(campo).toHaveValue('Shrek');
});

test('Quem sou eu? sem mostrar os personagens já escolhidos (QSE-02.3)', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openQse(page);
  const opcao = page.getByRole('checkbox', { name: 'Mostrar os personagens já escolhidos' });
  // Só faz sentido quando o grupo escreve.
  await page.getByRole('radio', { name: 'Dicionário', exact: true }).click();
  await expect(opcao).toHaveCount(0);
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await page.getByRole('radio', { name: 'Sorteado' }).click();
  await expect(opcao).toBeChecked();
  await opcao.click();
  await button(page, 'Começar Quem sou eu?').click();

  await expect(visibleText(page, 'Escolha em segredo.')).toBeVisible();
  await swipe(page);
  await expect(page.getByRole('textbox', { name: /^Quem (Bia|Caio) vai ser\?$/ })).toBeVisible();
  await expect(page.getByText('Já escolhidos')).toHaveCount(0);
});

test('Quem sou eu? termina com 3 acertos, no fim da rodada, e desempata pelo tempo', async ({
  page,
}) => {
  await page.clock.install();
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Davi', 'Eva']);
  await openQse(page);
  await page.getByRole('radio', { name: 'Dicionário', exact: true }).click();
  // QSE-01.5: já vem marcado.
  await expect(page.getByRole('radio', { name: '3 acertarem' })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Usar timer por vez' }).click();
  await button(page, 'Começar Quem sou eu?').click();
  for (const name of ['Ana', 'Bia', 'Caio', 'Davi', 'Eva']) {
    await expect(page.getByRole('heading', { name: `${name}, não olhe!` })).toBeVisible();
    await hold(page);
    await page.mouse.up();
    await swipe(page);
  }

  // Ana usa 1 minuto e Bia, 20 segundos: na mesma rodada, Bia passa à frente.
  await vezDe(page, 'Ana');
  await expect(visibleText(page, 'Rodada 1')).toBeVisible();
  await page.clock.fastForward(60_000);
  await button(page, 'Acertou').click();
  await vezDe(page, 'Bia');
  await page.clock.fastForward(20_000);
  await button(page, 'Acertou').click();
  await expect(page.getByLabel(/^1º Bia, .+, Rodada 1 · 0:2\d$/)).toBeVisible();
  await expect(page.getByLabel(/^2º Ana, .+, Rodada 1 · 1:0\d$/)).toBeVisible();

  // QSE-05.3: depois do terceiro acerto, Davi e Eva ainda jogam.
  await vezDe(page, 'Caio');
  await page.clock.fastForward(40_000);
  await button(page, 'Acertou').click();
  await vezDe(page, 'Davi');
  await expect(visibleText(page, 'Rodada 1 · Última rodada')).toBeVisible();
  await button(page, 'Acertou').click();
  await vezDe(page, 'Eva');
  await button(page, 'Errou').click();

  await expect(visibleText(page, 'Colocação final')).toBeVisible();
  await expect(page.getByLabel(/^1º Davi, /)).toBeVisible();
  await expect(page.getByLabel(/^4º Ana, /)).toBeVisible();
  await expect(page.getByLabel(/^Eva, .+, Não acertou$/)).toBeVisible();
  await expect(page.getByText(/perdeu!/)).toHaveCount(0);

  await button(page, 'Jogar de novo').click();
  await expect(page.getByRole('radio', { name: '3 acertarem' })).toBeChecked();
  // QSE-05.2: a origem e o timer também ficam como estavam.
  await expect(page.getByRole('radio', { name: 'Dicionário', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Usar timer por vez' })).not.toBeChecked();
});
