import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome } from './helpers';

test('os jogos aparecem em cartas, três por linha, e a escolhida fica azul (RF-10.14)', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 320, height: 640 });
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla', 'Duda']);
  await page.getByRole('button', { name: OFFLINE, exact: true }).click();

  const games = page.getByRole('radiogroup', { name: 'Jogo', exact: true }).getByRole('radio');
  await expect(games.first()).toBeVisible();
  const tops = await games.evaluateAll((cards) =>
    cards.slice(0, 4).map((card) => Math.round(card.getBoundingClientRect().top)),
  );
  expect(tops[1]).toBe(tops[0]);
  expect(tops[2]).toBe(tops[0]);
  expect(tops[3]).toBeGreaterThan(tops[0]);
  // Nenhum nome passa da borda da carta.
  expect(
    await games.evaluateAll((cards) => cards.every((c) => c.scrollWidth <= c.clientWidth)),
  ).toBe(true);

  const blue = 'rgb(26, 115, 217)';
  const free = games.and(page.getByRole('radio', { name: 'Partida livre', exact: true }));
  const fodinha = games.and(page.getByRole('radio', { name: 'Fodinha', exact: true }));
  await expect(free).toHaveCSS('background-color', blue);
  await fodinha.click();
  await expect(fodinha).toBeChecked();
  await expect(fodinha).toHaveCSS('background-color', blue);
  await expect(free).not.toHaveCSS('background-color', blue);
});
