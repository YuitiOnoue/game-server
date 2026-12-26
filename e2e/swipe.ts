import { expect, type Page } from '@playwright/test';

/** Arrasta a alça no trilho do gesto, inclusive para testar deslocamentos parciais. */
export async function swipe(page: Page, distance = 1) {
  const handle = page.getByTestId('swipe-handle').filter({ visible: true });
  const track = page.getByTestId('swipe-track').filter({ visible: true });
  const h = (await handle.boundingBox())!;
  const t = (await track.boundingBox())!;
  const y = h.y + h.height / 2;
  await page.mouse.move(h.x + h.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + (t.width - h.width) * distance, y, { steps: 10 });
  await page.mouse.up();
  if (distance < 1) {
    // Aguarde a alça voltar antes de tentar agarrá-la de novo (IMP-09.1).
    await expect.poll(async () => (await handle.boundingBox())!.x).toBeCloseTo(h.x, 0);
  }
}

/** Segura o cartão "Segure para…"; o segredo fica à vista até `page.mouse.up()`. */
export async function hold(page: Page) {
  await page
    .getByRole('button', { name: /^Segure para/ })
    .filter({ visible: true })
    .hover();
  await page.mouse.down();
}

/**
 * Impostor (IMP-02.2): segura para ver o papel, solta e desliza para passar. Devolve a palavra,
 * ou `null` para o impostor. `hint: null` confere que o impostor joga sem dica.
 */
export async function seeRole(page: Page, expected: { hint?: string | null } = {}) {
  const role = page.getByLabel(/^(Palavra secreta: |Você é o impostor)/).filter({ visible: true });
  await expect(role).toHaveCount(0);
  await hold(page);
  await expect(role).toBeVisible();
  const label = (await role.getAttribute('aria-label'))!;
  const word = label.startsWith('Palavra secreta: ')
    ? label.slice('Palavra secreta: '.length)
    : null;
  if (word === null && expected.hint !== undefined)
    expect(label).toContain(expected.hint === null ? 'Sem dica' : `Dica: ${expected.hint}`);
  await page.mouse.up();
  await expect(role).toHaveCount(0);
  await swipe(page);
  return word;
}

/** IMP-02.2: quem recebeu o celular confirma antes de poder ver seu papel. */
export async function seeSharedRole(page: Page, expected?: { hint?: string | null }) {
  await expect(page.getByLabel('Deslize para confirmar', { exact: true })).toBeVisible();
  await swipe(page);
  return seeRole(page, expected);
}

/** RNF-11: confere a cor do segredo coberto, azul se ainda não foi visto e cinza depois. */
export async function expectCovered(page: Page, name: string, state: 'novo' | 'visto') {
  await expect(page.getByRole('button', { name, exact: true }).filter({ visible: true })).toHaveCSS(
    'background-color',
    state === 'novo' ? 'rgb(26, 115, 217)' : 'rgb(224, 225, 230)',
  );
}
