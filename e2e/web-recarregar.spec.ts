import { expect, test } from './fixtures';

import { createSession, leaveSession, openHome } from './helpers';

/**
 * Versão web (RF-15.2, RF-15.3): recarregar a página não perde os dados e o app continua
 * gravando logo depois. Teste mínimo do problema do Safari, em que a página nova esperava
 * o arquivo do banco que a página anterior ainda segurava. O tempo de cada etapa vai para
 * o log, para comparar navegadores.
 */
// Só no Safari (Action "Safari (WebKit)"): no Chrome, a recarga já é conferida em
// nova-sessao.spec.ts e offline.spec.ts.
test.skip(({ browserName }) => browserName !== 'webkit', 'Reprodução do problema do Safari.');

test('recarregar várias vezes mantém os dados e continua gravando (RF-15.3)', async ({
  page,
  browserName,
}) => {
  const log = (step: string, start: number) =>
    console.log(`[${browserName}] ${step}: ${Math.round(performance.now() - start)} ms`);

  let t = performance.now();
  await openHome(page);
  log('abrir', t);

  for (const round of [1, 2, 3]) {
    t = performance.now();
    await createSession(page, `Rodada ${round}`, ['Ana']);
    log(`gravar sessão ${round}`, t);
    await leaveSession(page);

    t = performance.now();
    await page.reload();
    await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
    log(`recarregar ${round}`, t);
  }

  await page.goto('/sessoes');
  for (const round of [1, 2, 3]) await expect(page.getByText(`Rodada ${round}`)).toBeVisible();
});
