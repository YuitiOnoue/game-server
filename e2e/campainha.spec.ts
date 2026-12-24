import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab } from './helpers';

test('RF-17: vale o primeiro toque, antes de soltar, e o resultado abre numa janela', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Duelo', ['Ana', 'Bia']);
  await openMenuTab(page, 'Ferramentas');
  await page.getByRole('button', { name: 'Campainha' }).click();
  const first = page.getByRole('button', { name: 'Jogador 1' });
  const second = page.getByRole('button', { name: 'Jogador 2' });
  const again = page.getByRole('button', { name: 'Jogar novamente' });
  await expect(again).toHaveCount(0);
  const top = await first.boundingBox();
  const bottom = await second.boundingBox();
  expect(top!.y).toBeLessThan(bottom!.y);
  expect(Math.abs(top!.height - bottom!.height)).toBeLessThanOrEqual(1);
  // Sem rodapé: a segunda área vai até o fim da tela.
  const { height } = page.viewportSize()!;
  expect(height - (bottom!.y + bottom!.height)).toBeLessThanOrEqual(16);
  await second.hover();
  await page.mouse.down();
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  // Toque atrasado de quem perdeu, bem em cima de um botão da janela: não vale (RF-17.2).
  await again.tap({ force: true });
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  await page.mouse.up();
  // Tocar fora da janela também não faz nada, mesmo depois da espera.
  await expect(again).toBeEnabled();
  await page.touchscreen.tap(20, height - 20);
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  await page.setViewportSize({ width: 720, height: 360 });
  await expect.poll(async () => (await second.boundingBox())!.x).toBeGreaterThan(300);
  const left = await first.boundingBox();
  const right = await second.boundingBox();
  expect(Math.abs(left!.width - right!.width)).toBeLessThanOrEqual(1);
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  await again.click();
  await expect(page.getByText('Jogador 2 venceu!')).toHaveCount(0);
  await expect(second).toBeEnabled();
  await first.tap();
  await expect(page.getByText('Jogador 1 venceu!')).toBeVisible();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page.getByText('Jogador 1 venceu!')).toHaveCount(0);
  // Volta para a aba Ferramentas, de onde a campainha foi aberta.
  await expect(
    page.getByRole('button', { name: 'Campainha', exact: true }).filter({ visible: true }),
  ).toBeVisible();
});

test('RF-17.1: som e vibração desligam separados, ficam salvos e só tocam numa vitória', async ({
  page,
}) => {
  // Conta os alertas: a versão web vibra com navigator.vibrate e toca com um elemento de áudio.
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
  const alerts = () =>
    page.evaluate(
      () => (window as unknown as { alerts: { sound: number; vibrate: number } }).alerts,
    );
  const option = (name: string) => page.getByRole('checkbox', { name, exact: true });
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });

  await openHome(page);
  await createSession(page, 'Duelo', ['Ana', 'Bia']);
  await openMenuTab(page, 'Ferramentas');
  await button('Campainha').click();
  await button('Configurar campainha').click();
  await expect(option('Som')).toBeChecked();
  await expect(option('Vibrar')).toBeChecked();
  await button('Pronto').click();
  await button('Jogador 1').click();
  await expect(page.getByText('Jogador 1 venceu!')).toBeVisible();
  await expect.poll(alerts).toEqual({ sound: 1, vibrate: 1 });
  await button('Jogar novamente').click();

  // Mudar as opções não toca nem vibra.
  await button('Configurar campainha').click();
  await option('Som').click();
  await option('Vibrar').click();
  await option('Vibrar').click();
  await expect(option('Som')).not.toBeChecked();
  await expect(option('Vibrar')).toBeChecked();
  await button('Pronto').click();
  expect(await alerts()).toEqual({ sound: 1, vibrate: 1 });

  // O mesmo lado vence de novo: só a vibração.
  await button('Jogador 1').click();
  await expect.poll(alerts).toEqual({ sound: 1, vibrate: 2 });
  await button('Jogar novamente').click();

  await button('Configurar campainha').click();
  await option('Vibrar').click();
  await button('Pronto').click();
  await page.goBack();
  await button('Campainha').click();
  await button('Configurar campainha').click();
  await expect(option('Som')).not.toBeChecked();
  await expect(option('Vibrar')).not.toBeChecked();
  await button('Pronto').click();
  await button('Jogador 2').click();
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  expect(await alerts()).toEqual({ sound: 1, vibrate: 2 });
});
