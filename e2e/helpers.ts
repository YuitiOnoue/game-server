import { expect, type Page } from '@playwright/test';

/** Botões da aba Jogar que começam uma partida (RF-10.14), com a linha que o leitor de tela lê. */
export const OFFLINE = 'Partida offline. Um celular para todos';
export const ONLINE = 'Partida online. Cada um no próprio celular';

/** Abre a tela inicial e espera o banco local ficar pronto. */
export async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
}

/** Abre os Ajustes do app pela engrenagem da tela inicial. */
export async function openAppSettings(page: Page) {
  await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes', exact: true })).toBeVisible();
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

/** Digita os nomes e espera cada um entrar na lista, na nova sessão e na tela Jogadores. */
export async function addPlayers(page: Page, players: string[]) {
  const input = page.getByLabel('Nome do novo jogador');
  for (const player of players) {
    await input.fill(player);
    // O campo limpa quando o nome entra. Com a máquina ocupada, o Enter às vezes chega antes de o
    // campo guardar o nome: aí aperta de novo.
    await expect(async () => {
      if ((await input.inputValue()) !== '') await input.press('Enter');
      await expect(input).toHaveValue('', { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
  }
}

/** Cria uma sessão pela interface e espera o menu principal. */
export async function createSession(page: Page, name: string, players: string[]) {
  await page.getByText('Nova sessão').click();
  const input = page.getByLabel('Nome do novo jogador');
  await expect(input).toBeVisible();
  if (name) await page.getByLabel('Nome da sessão').fill(name);
  await addPlayers(page, players);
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

/** Jogadores em peões na aba Jogar do menu da sessão (RF-01.13), com até 8 pessoas. */
export function playerPawns(page: Page, count: number) {
  return page.getByRole('list', { name: `Jogadores (${count})` }).filter({ visible: true });
}

/** Abre uma aba do menu da sessão: Jogar, Ferramentas ou Sessão (RF-01.13). */
export async function openMenuTab(page: Page, name: 'Jogar' | 'Ferramentas' | 'Sessão') {
  await page.getByRole('tab', { name, exact: true }).filter({ visible: true }).click();
}

/** Abre os ajustes da partida, recolhidos embaixo do resumo das regras (RF-10.16). */
export async function openRules(page: Page) {
  await page
    .getByRole('button', { name: 'Personalizar mesa', exact: true })
    .filter({ visible: true })
    .click();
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

/**
 * Conta os alertas da página: a versão web vibra com `navigator.vibrate` e toca com um elemento de
 * áudio. Chame antes de abrir a página; a contagem recomeça se ela recarregar.
 */
export async function countAlerts(page: Page) {
  await page.addInitScript(() => {
    const alerts = { sound: 0, vibrate: 0 };
    Object.assign(window, { alerts });
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: () => {
        alerts.vibrate += 1;
        return true;
      },
    });
    HTMLMediaElement.prototype.play = () => {
      alerts.sound += 1;
      return Promise.resolve();
    };
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { alerts: { sound: number; vibrate: number } }).alerts,
    );
}
