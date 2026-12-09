import { expect, type Page } from '@playwright/test';

/** Abre a tela inicial e espera o banco local ficar pronto. */
export async function openHome(page: Page) {
  // TEMP: diagnóstico do WebKit (RF-15.2)
  const logs: string[] = [];
  page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  await page.goto('/');
  try {
    await expect(page.getByText('Iniciar sessão')).toBeVisible({ timeout: 30_000 });
  } catch (error) {
    const info = await page.evaluate(() => ({
      coi: globalThis.crossOriginIsolated,
      sab: typeof SharedArrayBuffer,
      opfs: typeof navigator.storage?.getDirectory,
      body: document.body.innerText.slice(0, 500),
    }));
    console.log('DIAG', JSON.stringify(info), '\nLOGS\n' + logs.slice(0, 40).join('\n'));
    throw error;
  }
}

/** Cria uma sessão pela interface e espera o menu principal. */
export async function createSession(page: Page, name: string, players: string[]) {
  await page.getByText('Iniciar sessão').click();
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

/** Volta do menu da sessão para a tela inicial, confirmando a pergunta (RF-01.14). */
export async function leaveSession(page: Page) {
  await page.goBack();
  await page.getByRole('button', { name: 'Voltar', exact: true }).filter({ visible: true }).click();
  await expect(page.getByText('Iniciar sessão').filter({ visible: true })).toBeVisible();
}
