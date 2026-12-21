import { expect, type Page } from '@playwright/test';

/** Abre a tela inicial e espera o banco local ficar pronto. */
export async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
}

/** Simula o navegador recusando o OPFS no worker do SQLite (RF-15.13). */
export const REFUSE_OPFS =
  "StorageManager.prototype.getDirectory = () => Promise.reject(new DOMException('The operation failed for an unknown transient reason (e.g. out of memory).', 'UnknownError'));\n";

export async function refusePersistentStorage(page: Page) {
  await page.route(/worker/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: REFUSE_OPFS + (await response.text()) });
  });
}

/** Cria uma sessão pela interface e espera o menu principal. */
export async function createSession(page: Page, name: string, players: string[]) {
  await page.getByText('Nova sessão').click();
  const input = page.getByLabel('Nome do novo jogador');
  await expect(input).toBeVisible();
  if (name) await page.getByLabel('Nome da sessão').fill(name);
  for (const player of players) {
    await input.fill(player);
    await input.press('Enter');
    // Espera o campo limpar antes do próximo nome, senão um nome pode se perder.
    await expect(input).toHaveValue('');
  }
  await page.getByRole('button', { name: 'Começar sessão' }).click();
  await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();
}

/**
 * Texto visível na tela. Na web, telas anteriores da pilha continuam montadas
 * (ocultas), então o mesmo texto pode existir mais de uma vez no DOM.
 */
export function visibleText(page: Page, text: string | RegExp) {
  return page.getByText(text).filter({ visible: true });
}

/** Abre uma aba do menu da sessão: Jogar, Ferramentas ou Sessão (RF-01.13). */
export async function openMenuTab(page: Page, name: 'Jogar' | 'Ferramentas' | 'Sessão') {
  await page.getByRole('tab', { name, exact: true }).filter({ visible: true }).click();
}

/** Sai do menu da sessão para a tela inicial pelo botão "Sair da sessão" (RF-01.14). */
export async function leaveSession(page: Page) {
  await openMenuTab(page, 'Sessão');
  await page
    .getByRole('button', { name: 'Sair da sessão', exact: true })
    .filter({ visible: true })
    .click();
  await expect(page.getByText('Nova sessão').filter({ visible: true })).toBeVisible();
}

/** Abre Presets ou Dicionário, no fim da aba Ferramentas do menu da sessão (RF-01.13). */
export async function openAppList(page: Page, name: 'Presets' | 'Dicionário') {
  await openMenuTab(page, 'Ferramentas');
  await page.getByRole('button', { name, exact: true }).filter({ visible: true }).click();
}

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
