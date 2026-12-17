import { expect, test } from './fixtures';

import { createSession, leaveSession, openHome } from './helpers';

/**
 * Versão web (RF-15.2, RF-15.3): recarregar a página não perde os dados e o app continua
 * gravando logo depois. Teste mínimo do problema do Safari, em que a página nova esperava
 * o arquivo do banco que a página anterior ainda segurava. O tempo de cada etapa vai para
 * o log, para comparar navegadores.
 */
// Só no Safari: no Chrome, a recarga já é conferida em
// nova-sessao.spec.ts e offline.spec.ts.
test.skip(({ browserName }) => browserName !== 'webkit', 'Reprodução do problema do Safari.');

// A recarga pode cortar um carregamento ainda em andamento no servidor de desenvolvimento: o
// WebKit registra "NetworkError", e a tela de erro do Expo tenta /symbolicate (ou
// /_expo/error-overlay-meta) com a página já saindo, o que o WebKit bloqueia por "access control
// checks". Não acontece na versão publicada e não é erro do banco, que o teste confere abaixo.
// A lista vai dentro de [valor, opções]: um array solto em test.use vira [valor, opções] para o
// Playwright, e só o primeiro padrão chegaria ao teste.
test.use({
  ignoredErrors: [
    [
      /^pageerror: NetworkError: +A network error occurred\.$/,
      /^pageerror: .*\/(symbolicate|_expo\/error-overlay-meta) due to access control checks\.$/,
    ],
    { scope: 'test' },
  ],
});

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
