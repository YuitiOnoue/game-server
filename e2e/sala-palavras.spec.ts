import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';
import { hold, swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const drawn = (page: Page) => page.getByLabel(/^Palavra sorteada:/).filter({ visible: true });

/** Segura o cartão, lê a palavra e solta. */
async function readWord(page: Page): Promise<string> {
  await hold(page);
  await expect(drawn(page)).toBeVisible();
  const label = (await drawn(page).getAttribute('aria-label'))!;
  await page.mouse.up();
  await expect(drawn(page)).toHaveCount(0);
  return /^Palavra sorteada: (.+?)\./.exec(label)![1];
}

/** Ana abre a sala; Bia e Caio entram. Duda fica sem aparelho. */
async function openRoom(page: Page, newContext: NewContext, baseURL: string | undefined) {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Duda']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const [bia, caio] = await Promise.all(
    ['Bia', 'Caio'].map(async (name) => {
      const guest = await (await newContext({ baseURL })).newPage();
      await guest.goto(`/s/${code}`);
      await button(guest, name).click();
      await expect(guest.getByRole('heading', { name })).toBeVisible();
      return guest;
    }),
  );
  await page.goBack();
  return { bia, caio };
}

const chooseTurn = (page: Page, name: string) =>
  page
    .getByRole('radiogroup', { name: 'De quem é a vez' })
    .getByRole('radio', { name, exact: true })
    .click();

test('RF-08.12: a palavra vai só para o aparelho de quem está na vez', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL);
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Palavras').click();
  await page.getByRole('radio', { name: 'Animais' }).click();
  await page.getByRole('checkbox', { name: 'Mostrar palavras proibidas' }).click();
  await chooseTurn(page, 'Bia');
  await expect(visibleText(page, 'A palavra vai só para o celular de Bia.')).toBeVisible();
  await button(page, 'Sortear palavra').click();

  // Só Bia tem o cartão. Os outros sabem de quem é a vez.
  await expect(button(bia, 'Segure para ver a palavra')).toBeVisible();
  await expect(visibleText(page, /^A palavra está no celular de/)).toBeVisible();
  await expect(caio.getByText(/^A palavra é de/)).toBeVisible();
  for (const other of [page, caio]) {
    await expect(button(other, 'Segure para ver a palavra')).toHaveCount(0);
  }
  await hold(bia);
  await expect(bia.getByText('Não pode falar:')).toBeVisible();
  await bia.mouse.up();
  const first = await readWord(bia);

  // Bia sorteia a próxima sem o host, uma palavra por gesto.
  const remaining = visibleText(page, /(?:Resta|Restam) \d+ de \d+ nesta sessão/);
  const left = Number(/\d+/.exec((await remaining.textContent())!)![0]);
  await swipe(bia);
  await expect(remaining).toHaveText(new RegExp(`^(?:Resta|Restam) ${left - 1} de `));
  const second = await readWord(bia);
  expect(second).not.toBe(first);

  // A palavra continua com ela enquanto o host usa outra tela e depois de recarregar (RF-14.9).
  await page.goBack();
  await expect(button(page, 'Palavras')).toBeVisible();
  expect(await readWord(bia)).toBe(second);
  await button(page, 'Palavras').click();
  await expect(visibleText(page, /^A palavra está no celular de/)).toBeVisible();
  await page.reload();
  await expect(visibleText(page, /^A palavra está no celular de/)).toBeVisible();
  await expect(bia.getByText(/^Aguardando o anfitrião/)).toHaveCount(0);
  expect(await readWord(bia)).toBe(second);

  // RF-14.5: Bia cai, e o host traz a palavra para o próprio celular.
  await bia.context().close();
  await expect(visibleText(page, /^Bia está sem conexão/)).toBeVisible();
  await button(page, 'Mostrar neste celular').click();
  expect(await readWord(page)).toBe(second);

  // A próxima vez é de Caio; depois, de Duda, que não tem aparelho.
  await button(page, 'Passar a vez').click();
  await expect(page.getByRole('radio', { name: 'Caio', exact: true })).toBeChecked();
  await button(page, 'Sortear palavra').click();
  await expect(button(caio, 'Segure para ver a palavra')).toBeVisible();
  await button(page, 'Passar a vez').click();
  await expect(caio.getByText('Aguardando o anfitrião')).toBeVisible();
  await expect(visibleText(page, 'A palavra aparece neste celular.')).toBeVisible();
  await button(page, 'Sortear palavra').click();
  await expect(page.getByRole('heading', { name: 'Duda' }).filter({ visible: true })).toBeVisible();
  await readWord(page);
  await expect(button(caio, 'Segure para ver a palavra')).toHaveCount(0);
});

test('RF-08.12: cada um escreve as palavras do grupo no próprio celular', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL);
  const write = async (device: Page, text: string, action: string) => {
    await device.getByRole('textbox', { name: 'Palavra 1' }).filter({ visible: true }).fill(text);
    await button(device, action).click();
  };
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Palavras').click();
  await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Escrever palavras').click();

  // Todos ao mesmo tempo. Uma palavra repetida volta com o motivo.
  await write(caio, 'Sol', 'Enviar palavra');
  await expect(caio.getByText(/^Palavras enviadas/)).toBeVisible();
  await write(bia, 'sol', 'Enviar palavra');
  await expect(bia.getByText(/^Escolha palavras diferentes/)).toBeVisible();
  // O celular do host é de Ana e depois passa por Duda, que não tem aparelho.
  await swipe(page);
  await write(page, 'Lua', 'Guardar palavra');
  await expect(page.getByRole('heading', { name: 'Duda' }).filter({ visible: true })).toBeVisible();
  await swipe(page);
  await write(page, 'Rio', 'Guardar palavra');
  await expect(visibleText(page, '3 de 4 já escreveram')).toBeVisible();
  await write(bia, 'Mar', 'Enviar palavra');

  await expect(visibleText(page, 'Palavras restantes: 4')).toBeVisible();
  await chooseTurn(page, 'Bia');
  await button(page, 'Sortear palavra').click();
  const words = [await readWord(bia)];
  for (let left = 2; left >= 0; left--) {
    await swipe(bia);
    await expect(visibleText(page, `Palavras restantes: ${left}`)).toBeVisible();
    words.push(await readWord(bia));
  }
  expect(words.sort()).toEqual(['Lua', 'Mar', 'Rio', 'Sol']);
  await expect(bia.getByText(/^Esta é a última palavra/)).toBeVisible();
  await expect(bia.getByTestId('swipe-track')).toHaveCount(0);

  // A rodada nova também vai para os aparelhos.
  await button(page, 'Passar a vez').click();
  await button(page, 'Nova rodada de palavras').click();
  await expect(bia.getByText('Escreva em segredo')).toBeVisible();
  await button(page, 'Cancelar rodada de palavras').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
});
