import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ONLINE, createSession, openHome, visibleText, undoMove } from './helpers';
import { swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function write(page: Page, author: string) {
  for (let i = 1; i <= 5; i++) {
    await page.getByRole('textbox', { name: `Item ${i}` }).fill(`${author} ${i}`);
  }
  await button(page, 'Enviar itens').click();
}

/** Alça do item, pelo número que o autor deu. */
const handle = (page: Page, n: number) =>
  page.getByLabel(new RegExp(`^\\S+ ${n}, \\dº lugar$`)).filter({ visible: true });

/** Espera a animação: os cinco itens parados, um embaixo do outro, com o mesmo espaço. */
async function settled(page: Page) {
  const gaps = async () => {
    const boxes = await page
      .getByLabel(/, \dº lugar$/)
      .filter({ visible: true })
      .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().y));
    const ys = boxes.sort((a, b) => a - b);
    return ys.slice(1).map((y, i) => Math.round(y - ys[i]));
  };
  await expect.poll(gaps).toEqual([72, 72, 72, 72]);
}

/** Arrasta cada item do autor para a sua posição, na ordem dada. */
async function order(page: Page, places: number[], submit: string) {
  await settled(page);
  for (const [i, n] of places.entries()) {
    const place = `${i + 1}º lugar`;
    const target = page.getByLabel(new RegExp(`, ${place}$`)).filter({ visible: true });
    await handle(page, n).scrollIntoViewIfNeeded();
    const from = (await handle(page, n).boundingBox())!;
    const to = (await target.boundingBox())!;
    const x = from.x + from.width / 2;
    await page.mouse.move(x, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, to.y + to.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(handle(page, n)).toHaveAccessibleName(new RegExp(`, ${place}$`));
    await settled(page);
  }
  await button(page, submit).click();
}

const points = (page: Page, name: string, value: string) =>
  expect(
    page.getByLabel(`${name}: ${value}`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();

test('TOP-01 a TOP-05: host, convidado e jogador sem aparelho jogam até o fim', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(130_000);
  await page.clock.install();
  await openHome(page);
  await createSession(page, 'Top', ['Ana', 'Bruno', 'Carla']);
  // RF-10.14: sem sala aberta, a Partida online mostra os jogos e leva à sala.
  await button(page, ONLINE).click();
  await expect(visibleText(page, 'A sala está fechada')).toBeVisible();
  await page.getByRole('radio', { name: 'Meu top 5', exact: true }).click();
  await expect(button(page, 'Começar Meu top 5')).toHaveCount(0);
  await button(page, 'Abrir sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();

  const context = await newContext({ baseURL: baseURL! });
  const bruno = await context.newPage();
  await bruno.goto(`/s/${code}`);
  await button(bruno, 'Bruno').click();
  await expect(bruno.getByRole('heading', { name: 'Bruno' })).toBeVisible();

  await page.goBack();
  await expect(visibleText(page, `Sala ${code} aberta`)).toBeVisible();
  await expect(visibleText(page, '1 de 2 convidados conectados')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Meu top 5', exact: true })).toBeChecked();
  await expect(button(page, 'Começar Meu top 5')).toBeDisabled();
  await page.getByRole('radio', { name: 'Comidas favoritas' }).click();
  // TOP-01.3 e TOP-01.6: 2 minutos de início, editáveis, e cada um vê para quem escreve.
  await expect(visibleText(page, '2:00')).toBeVisible();
  await button(page, 'Diminuir tempo de cada vez').click();
  await expect(visibleText(page, '2:00')).toHaveCount(0);
  await button(page, 'Aumentar tempo de cada vez').click();
  await expect(visibleText(page, '2:00')).toBeVisible();
  await page.getByRole('radio', { name: 'Ordem da sala' }).click();
  await button(page, 'Começar Meu top 5').click();

  // TOP-02: cada um escreve; Carla usa o celular do host (RF-14.5).
  await expect(bruno.getByText(/^Você escreve para.*Carla$/)).toBeVisible();
  await write(bruno, 'Bruno');
  await expect(bruno.getByText('Itens enviados.', { exact: false })).toBeVisible();
  await swipe(page);
  await write(page, 'Ana');
  await expect(page.getByRole('heading', { name: 'Carla' })).toBeVisible();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Item 1' }).fill('Igual');
  await page.getByRole('textbox', { name: 'Item 2' }).fill('igual');
  await expect(visibleText(page, 'Use 5 itens diferentes.')).toBeVisible();
  await write(page, 'Carla');

  // Vez de Ana: ela ordena, e a ordem não chega ao convidado (RF-14.8).
  // TOP-03.3: o tempo já corre para todos antes de a ordem ser enviada.
  await expect(bruno.getByLabel(/^Tempo restante:/)).toBeVisible();
  await swipe(page);
  await expect(page.getByLabel(/^Tempo restante:/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/^Ana \d$/).filter({ visible: true })).toHaveCount(0);
  await order(page, [1, 2, 3, 4, 5], 'Enviar ordem');
  // RF-14.9: recarregar no meio mantém a vez nos dois aparelhos.
  await bruno.reload();
  await expect(bruno.getByRole('heading', { name: /^O top 5 de/ })).toBeVisible();
  // Pelo teclado, as setas movem o item, uma posição por vez (TOP-03.1).
  await handle(bruno, 3).focus();
  for (let i = 0; i < 4; i++) await bruno.keyboard.press('ArrowUp');
  await expect(handle(bruno, 3)).toHaveAccessibleName(/, 1º lugar$/);
  await bruno.keyboard.press('ArrowDown');
  await expect(handle(bruno, 3)).toHaveAccessibleName(/, 2º lugar$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Carla' })).toBeVisible();
  await swipe(page);
  await order(page, [1, 2, 3, 5, 4], 'Enviar palpite');
  await order(bruno, [1, 2, 3, 4, 5], 'Enviar palpite');
  await expect(bruno.getByText('Você acertou 5 de 5')).toBeVisible();
  for (const device of [page, bruno]) {
    await points(device, 'Ana', '8 pontos');
    await points(device, 'Bruno', '5 pontos');
    await points(device, 'Carla', '3 pontos');
  }

  // FRA-01.4: o Impostor não começa com o Meu top 5 em andamento.
  await page.goBack();
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await expect(button(page, 'Começar Impostor')).toHaveCount(0);
  await button(page, 'Continuar Meu top 5').click();
  await button(page, 'Próxima vez').click();

  // Vez de Bruno, no aparelho dele; só Carla não envia e o tempo revela a ordem (TOP-03.4).
  await expect(bruno.getByRole('heading', { name: 'Sua vez, Bruno!' })).toBeVisible();
  await swipe(page);
  await order(page, [5, 4, 3, 2, 1], 'Enviar palpite');
  await order(bruno, [5, 4, 3, 2, 1], 'Enviar ordem');
  await expect(bruno.getByText('Ordem enviada.', { exact: false })).toBeVisible();
  // O salto passa do prazo, e a revelação ainda espera 5 s pelos palpites guardados.
  await page.clock.fastForward(125_000);
  await page.clock.fastForward(5_000);
  await expect(button(page, 'Próxima vez')).toBeVisible();
  await points(bruno, 'Bruno', '5 pontos');
  await points(bruno, 'Carla', '0 pontos');

  // TOP-05: encerrar mostra a colocação para todos, e desfazer volta para a revelação.
  await button(page, 'Encerrar').click();
  await page
    .getByRole('alert', { name: 'Encerrar partida?' })
    .getByRole('button', { name: 'Encerrar', exact: true })
    .click();
  await expect(visibleText(page, 'Ana venceu!')).toBeVisible();
  await points(page, '1º Ana', '13 pontos');
  await points(bruno, '2º Bruno', '10 pontos');
  await undoMove(page, 'Desfazer fim da partida');
  await button(page, 'Próxima vez').click();
  await expect(bruno.getByRole('heading', { name: /^O top 5 de.*Carla$/ })).toBeVisible();
  await context.close();
});
