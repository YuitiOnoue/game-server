import { expect, type Page } from '@playwright/test';

/** Botões da aba Jogar que começam uma partida (RF-10.14), com a linha que o leitor de tela lê. */
export const OFFLINE = 'Partida offline. Um celular para todos';
export const ONLINE = 'Partida online. Cada um no próprio celular';

/** Abre a tela inicial e espera o banco local ficar pronto. */
export async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
}

/**
 * Espera a fonte dos ícones terminar de carregar. Use antes de recarregar ou trocar de página logo
 * depois de abrir uma tela: no Safari, a fonte cortada no meio vira "NetworkError" no console.
 */
export async function waitForFonts(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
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

/** "Desfazer" do topo dos jogos: o ícone abre a confirmação, que diz o que será desfeito (RF-11.3). */
export async function undoMove(page: Page, label: string) {
  await page.getByRole('button', { name: label, exact: true }).filter({ visible: true }).click();
  const dialog = page.getByRole('alert', { name: `${label}?` });
  await dialog.getByRole('button', { name: 'Desfazer', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}
