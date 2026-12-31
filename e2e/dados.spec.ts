import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

/** Botão visível pelo rótulo acessível exato. */
function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).filter({ visible: true });
}

async function add(page: Page, die: string, times = 1) {
  for (let i = 0; i < times; i++) await button(page, `Aumentar quantidade de ${die}`).click();
}

/** Valores de um grupo na tela de resultado, lidos do rótulo "d6: 3, 5". */
async function groupValues(page: Page, label: string): Promise<string[]> {
  const group = page.getByLabel(new RegExp(`^${label}: `)).filter({ visible: true });
  await expect(group).toHaveCount(1);
  const text = (await group.getAttribute('aria-label')) ?? '';
  return text.replace(`${label}: `, '').split(', ');
}

async function createDie(page: Page, name: string, faces: string[]) {
  await button(page, 'Adicionar dado personalizado').click();
  await page.getByLabel('Nome do dado').fill(name);
  // Começa com 6 faces.
  for (let i = 6; i > faces.length; i--) await button(page, 'Diminuir quantidade de faces').click();
  for (let i = 6; i < faces.length; i++) await button(page, 'Aumentar quantidade de faces').click();
  for (const [i, face] of faces.entries()) await page.getByLabel(`Face ${i + 1}`).fill(face);
  await button(page, 'Criar dado').click();
  await expect(button(page, 'Adicionar dado personalizado')).toBeVisible();
}

test.describe('Dados e moeda (RF-06)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    // Uma sessão com 1 jogador já pode usar os dados (RF-01.9).
    await createSession(page, 'RPG', ['Ana']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Dados e moeda').click();
    await expect(visibleText(page, 'Escolha os dados com + e −.')).toBeVisible();
  });

  test('abrir e voltar não grava no banco nem reserva memória a cada consulta (RF-06.9)', async ({
    page,
  }) => {
    await page.evaluate(() => {
      const counts = { reads: 0, writes: 0, buffers: 0 };
      Object.assign(window, { dbCounts: counts });
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
        const source = (args[0] as { data?: { source?: string } }).data?.source ?? '';
        if (/^select/i.test(source)) counts.reads++;
        if (/^(insert|update|delete)/i.test(source)) counts.writes++;
        return post.apply(this, args as Parameters<typeof post>);
      };
      window.SharedArrayBuffer = new Proxy(window.SharedArrayBuffer, {
        construct(target, args) {
          counts.buffers++;
          return Reflect.construct(target, args);
        },
      });
    });
    const counts = () =>
      page.evaluate(
        () =>
          (window as unknown as { dbCounts: { reads: number; writes: number; buffers: number } })
            .dbCounts,
      );

    for (let i = 0; i < 3; i++) {
      await page.goBack();
      await button(page, 'Dados e moeda').click();
      await expect(visibleText(page, 'Escolha os dados com + e −.')).toBeVisible();
    }
    // Sem gravação no meio, reabrir usa as leituras guardadas.
    expect(await counts()).toEqual({ reads: 0, writes: 0, buffers: 0 });

    // Mudar a seleção continua gravando, ainda sem reservar memória.
    await add(page, 'd6');
    await expect(visibleText(page, '1×d6')).toBeVisible();
    expect(await counts()).toMatchObject({ writes: 1, buffers: 0 });
  });

  test('combina tipos, mostra cada valor e a soma, e mantém a seleção', async ({ page }) => {
    await expect(button(page, 'Jogar')).toBeDisabled();
    await add(page, 'd20');
    await add(page, 'd6', 2);
    await add(page, 'Moeda');
    await expect(visibleText(page, '1×Moeda + 2×d6 + 1×d20')).toBeVisible();

    await button(page, 'Jogar').click();
    await expect(button(page, 'Rolar de novo')).toBeVisible();
    const d6 = await groupValues(page, 'd6');
    const d20 = await groupValues(page, 'd20');
    const coin = await groupValues(page, 'Moeda');
    expect(d6).toHaveLength(2);
    for (const v of d6) expect(Number(v)).toBeGreaterThanOrEqual(1);
    for (const v of d6) expect(Number(v)).toBeLessThanOrEqual(6);
    expect(Number(d20[0])).toBeLessThanOrEqual(20);
    expect(['Cara', 'Coroa']).toContain(coin[0]);
    // A moeda não entra na soma.
    const total = [...d6, ...d20].reduce((sum, v) => sum + Number(v), 0);
    await expect(page.getByLabel(`Soma: ${total}`).filter({ visible: true })).toBeVisible();

    // Ao voltar, a seleção continua escolhida, inclusive depois de sair da tela.
    await page.goBack();
    await expect(visibleText(page, '1×Moeda + 2×d6 + 1×d20')).toBeVisible();
    await page.goBack();
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Dados e moeda').click();
    await expect(visibleText(page, '1×Moeda + 2×d6 + 1×d20')).toBeVisible();

    await button(page, 'Zerar').click();
    await expect(button(page, 'Jogar')).toBeDisabled();
  });

  test('rolar novamente repete a mesma seleção e grava no histórico', async ({ page }) => {
    await add(page, 'Moeda');
    await add(page, 'd6', 2);
    await button(page, 'Jogar').click();
    await expect(visibleText(page, '2ª rolagem')).toHaveCount(0);

    await button(page, 'Rolar de novo').click();
    await expect(visibleText(page, '2ª rolagem')).toBeVisible();
    expect(await groupValues(page, 'Moeda')).toHaveLength(1);
    expect(await groupValues(page, 'd6')).toHaveLength(2);
    await button(page, 'Rolar de novo').click();
    await expect(visibleText(page, '3ª rolagem')).toBeVisible();

    // Voltar leva direto à tela de dados, com a seleção mantida.
    await page.goBack();
    await expect(visibleText(page, '1×Moeda + 2×d6')).toBeVisible();
    await button(page, 'Histórico de dados').click();
    await expect(page.getByLabel(/^Moeda: /).filter({ visible: true })).toHaveCount(3);
  });

  test('cria dado personalizado; faces numéricas somam e texto não', async ({ page }) => {
    // Validação: nome de dado padrão e faces vazias.
    await button(page, 'Adicionar dado personalizado').click();
    await page.getByLabel('Nome do dado').fill('D6');
    await button(page, 'Criar dado').click();
    await expect(page.getByRole('alert')).toHaveText('Já existe um dado com esse nome.');
    await page.getByLabel('Nome do dado').fill('Vazio');
    await button(page, 'Criar dado').click();
    await expect(page.getByRole('alert')).toHaveText('Preencha o valor de todas as faces.');
    // Sair com mudança não salva pergunta antes (guia de interface, T3).
    await page.goBack();
    await expect(visibleText(page, 'Descartar alterações?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).filter({ visible: true }).click();
    await expect(page.getByLabel('Nome do dado')).toHaveValue('Vazio');
    await page.goBack();
    await button(page, 'Descartar').click();
    await expect(button(page, 'Adicionar dado personalizado')).toBeVisible();

    await createDie(page, 'Bônus', ['+2', '+2']);
    await createDie(page, 'Cor', ['Azul', 'Azul', 'Azul']);
    await expect(visibleText(page, '2 faces: +2, +2')).toBeVisible();

    await add(page, 'Bônus', 2);
    await add(page, 'Cor');
    await button(page, 'Jogar').click();
    expect(await groupValues(page, 'Bônus')).toEqual(['+2', '+2']);
    expect(await groupValues(page, 'Cor')).toEqual(['Azul']);
    await expect(page.getByLabel('Soma: 4').filter({ visible: true })).toBeVisible();
  });

  test('edita e exclui dado personalizado; o histórico continua', async ({ page }) => {
    await createDie(page, 'Cor', ['Azul', 'Verde']);
    await add(page, 'Cor');
    await button(page, 'Jogar').click();
    await expect(page).toHaveURL(/\/jogada(?:\?|$)/);
    await page.goBack();

    await button(page, 'Editar dado Cor').click();
    await expect(page.getByLabel('Nome do dado')).toHaveValue('Cor');
    await page.getByLabel('Nome do dado').fill('Cores');
    await button(page, 'Salvar').click();
    await expect(page.getByText('Cores', { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(visibleText(page, '1×Cores')).toBeVisible();

    await button(page, 'Editar dado Cores').click();
    await button(page, 'Excluir dado').click();
    await button(page, 'Excluir').click();
    await expect(button(page, 'Editar dado Cores')).toHaveCount(0);
    // Excluir tira o dado da seleção.
    await expect(button(page, 'Jogar')).toBeDisabled();

    await button(page, 'Histórico de dados').click();
    await expect(page.getByLabel(/^Cor: (Azul|Verde)$/).filter({ visible: true })).toBeVisible();
  });

  test('histórico lista as jogadas da mais recente para a mais antiga', async ({ page }) => {
    await button(page, 'Histórico de dados').click();
    await expect(visibleText(page, 'Nenhuma jogada de dados nesta sessão ainda.')).toBeVisible();
    await page.goBack();

    await add(page, 'd4');
    await button(page, 'Jogar').click();
    await expect(page).toHaveURL(/\/jogada(?:\?|$)/);
    await page.goBack();
    await button(page, 'Zerar').click();
    await add(page, 'Moeda');
    await button(page, 'Jogar').click();
    await expect(page).toHaveURL(/\/jogada(?:\?|$)/);
    await page.goBack();

    await button(page, 'Histórico de dados').click();
    const items = page.getByLabel(/^(d4|Moeda): /).filter({ visible: true });
    await expect(items).toHaveCount(2);
    await expect(items.first()).toHaveAttribute('aria-label', /^Moeda: (Cara|Coroa)$/);
    await expect(items.nth(1)).toHaveAttribute('aria-label', /^d4: [1-4] · Soma: [1-4]$/);
  });
});

test.describe('Resumo por tipo de dado (RF-06.10)', () => {
  test('mostra a soma de cada tipo, conta as moedas e destaca maior e menor', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'RPG', ['Ana']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Dados e moeda').click();
    await add(page, 'd6', 20);
    await add(page, 'Moeda', 3);
    await add(page, 'd20');
    await button(page, 'Jogar').click();

    const d6 = (await groupValues(page, 'd6')).map(Number);
    const sum = d6.reduce((a, b) => a + b, 0);
    await expect(visibleText(page, `Soma do d6: ${sum}`)).toBeVisible();
    // Com 20 dados, todos iguais é praticamente impossível.
    const highest = page.getByLabel('Maior valor: ' + Math.max(...d6), { exact: true });
    const lowest = page.getByLabel('Menor valor: ' + Math.min(...d6), { exact: true });
    expect(await highest.count()).toBe(d6.filter((v) => v === Math.max(...d6)).length);
    expect(await lowest.count()).toBe(d6.filter((v) => v === Math.min(...d6)).length);

    const coins = await groupValues(page, 'Moeda');
    const heads = coins.filter((c) => c === 'Cara').length;
    const counts = (
      [
        ['Cara', heads],
        ['Coroa', 3 - heads],
      ] as const
    )
      .filter(([, n]) => n > 0)
      .toSorted((a, b) => b[1] - a[1])
      .map(([face, n]) => `${face}: ${n}`)
      .join(' · ');
    await expect(visibleText(page, counts)).toBeVisible();

    // Um dado só do tipo: sem soma parcial nem destaque.
    await expect(page.getByText(/^Soma do d20:/)).toHaveCount(0);
  });
});

test.describe('Dado de jogadores', () => {
  test('em tela de 320 px, o nome dos dados aparece inteiro, sem partir (RNF-06)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openHome(page);
    await createSession(page, 'Noite de jogos', ['Ana', 'Bia']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Dados e moeda').click();
    for (const name of ['Jogadores', 'Moeda', 'Número']) {
      const [lines, cut] = await visibleText(page, new RegExp(`^${name}$`)).evaluate((el) => [
        Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
        el.scrollWidth > el.clientWidth + 1,
      ]);
      expect([lines, cut], name).toEqual([1, false]);
    }
  });

  test('sorteia um jogador da sessão e acompanha a lista de jogadores', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite de jogos', ['Ana', 'Bia', 'Caio']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Dados e moeda').click();
    await expect(
      page.getByLabel('Sorteia um jogador: Ana, Bia, Caio', { exact: true }),
    ).toBeVisible();
    // É a primeira opção da lista, antes da moeda (RF-06.9).
    const increase = page
      .getByRole('button', { name: /^Aumentar quantidade de / })
      .filter({ visible: true });
    await expect(increase.nth(0)).toHaveAccessibleName('Aumentar quantidade de Jogadores');
    await expect(increase.nth(1)).toHaveAccessibleName('Aumentar quantidade de Moeda');

    await add(page, 'Jogadores');
    await expect(visibleText(page, '1×Jogadores')).toBeVisible();
    await button(page, 'Jogar').click();
    const [drawn] = await groupValues(page, 'Jogadores');
    expect(['Ana', 'Bia', 'Caio']).toContain(drawn);
    const colors: Record<string, string> = {
      Ana: 'rgb(37, 125, 224)',
      Bia: 'rgb(244, 114, 48)',
      Caio: 'rgb(0, 184, 148)',
    };
    await expect(
      page.getByLabel(`Jogadores: ${drawn}`, { exact: true }).getByTestId('player-color-mark'),
    ).toHaveCSS('background-color', colors[drawn]);
    // Nomes não entram na soma.
    await expect(page.getByLabel(/^Soma:/).filter({ visible: true })).toHaveCount(0);

    // "Rolar de novo" também sorteia um jogador.
    await button(page, 'Rolar de novo').click();
    await expect(visibleText(page, '2ª rolagem')).toBeVisible();
    const [again] = await groupValues(page, 'Jogadores');
    expect(['Ana', 'Bia', 'Caio']).toContain(again);
  });
});

test.describe('Número e Letra (RF-06.13, RF-06.14)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'RPG', ['Ana']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Dados e moeda').click();
    await expect(visibleText(page, 'Escolha os dados com + e −.')).toBeVisible();
  });

  test('sorteia número no intervalo escolhido e uma letra (RF-06.13, RF-06.14)', async ({
    page,
  }) => {
    // Com 1 jogador não existe o dado de jogadores.
    await expect(button(page, 'Aumentar quantidade de Jogadores')).toHaveCount(0);
    await expect(visibleText(page, 'Sorteia um número de 1 a 100')).toBeVisible();
    await page.getByLabel('De (dado Número)').fill('-3');
    await page.getByLabel('Até (dado Número)').fill('-1');
    await expect(visibleText(page, 'Sorteia um número de -3 a -1')).toBeVisible();
    await add(page, 'Número', 3);
    await add(page, 'Letra');
    await button(page, 'Jogar').click();

    const numbers = await groupValues(page, 'Número');
    expect(numbers).toHaveLength(3);
    for (const v of numbers) expect(['-3', '-2', '-1']).toContain(v);
    const [letter] = await groupValues(page, 'Letra');
    expect(letter).toMatch(/^[A-Z]$/);
    // O número entra na soma; a letra não.
    const total = numbers.reduce((sum, v) => sum + Number(v), 0);
    await expect(page.getByLabel(`Soma: ${total}`).filter({ visible: true })).toBeVisible();

    // O intervalo fica salvo na sessão.
    await page.goBack();
    await expect(visibleText(page, '3×Número + 1×Letra')).toBeVisible();
    await page.goBack();
    await button(page, 'Dados e moeda').click();
    await expect(visibleText(page, 'Sorteia um número de -3 a -1')).toBeVisible();
  });
});
