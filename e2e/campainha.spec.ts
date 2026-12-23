import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab } from './helpers';

test('RF-17: vale o primeiro toque, antes de soltar, e a nova rodada libera os dois lados', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Duelo', ['Ana', 'Bia']);
  await openMenuTab(page, 'Ferramentas');
  await page.getByRole('button', { name: 'Campainha' }).click();
  const first = page.getByRole('button', { name: 'Jogador 1' });
  const second = page.getByRole('button', { name: 'Jogador 2' });
  const reset = page.getByRole('button', { name: 'Nova rodada' });
  await expect(reset).toBeDisabled();
  const top = await first.boundingBox();
  const bottom = await second.boundingBox();
  expect(top!.y).toBeLessThan(bottom!.y);
  expect(Math.abs(top!.height - bottom!.height)).toBeLessThanOrEqual(1);
  await second.hover();
  await page.mouse.down();
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  await page.mouse.up();
  await first.tap({ force: true });
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  await page.setViewportSize({ width: 720, height: 360 });
  await expect.poll(async () => (await second.boundingBox())!.x).toBeGreaterThan(300);
  const left = await first.boundingBox();
  const right = await second.boundingBox();
  expect(Math.abs(left!.width - right!.width)).toBeLessThanOrEqual(1);
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  await reset.click();
  await expect(second).toBeEnabled();
  await first.tap();
  await expect(page.getByText('Jogador 1 venceu!')).toBeVisible();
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
  await expect(option('Som')).toBeChecked();
  await expect(option('Vibrar')).toBeChecked();
  await button('Jogador 1').click();
  await expect(page.getByText('Jogador 1 venceu!')).toBeVisible();
  await expect.poll(alerts).toEqual({ sound: 1, vibrate: 1 });

  // Mudar as opções com o resultado na tela não toca, não vibra e não libera a rodada.
  await option('Som').click();
  await option('Vibrar').click();
  await option('Vibrar').click();
  await expect(option('Som')).not.toBeChecked();
  await expect(option('Vibrar')).toBeChecked();
  await expect(page.getByText('Jogador 1 venceu!')).toBeVisible();
  expect(await alerts()).toEqual({ sound: 1, vibrate: 1 });

  // O mesmo lado vence de novo: só a vibração.
  await button('Nova rodada').click();
  await button('Jogador 1').click();
  await expect.poll(alerts).toEqual({ sound: 1, vibrate: 2 });

  await option('Vibrar').click();
  await page.goBack();
  await button('Campainha').click();
  await expect(option('Som')).not.toBeChecked();
  await expect(option('Vibrar')).not.toBeChecked();
  await button('Jogador 2').click();
  await expect(page.getByText('Jogador 2 venceu!')).toBeVisible();
  expect(await alerts()).toEqual({ sound: 1, vibrate: 2 });

  // Deitado, as áreas continuam maiores que o rodapé.
  await page.setViewportSize({ width: 720, height: 360 });
  await expect
    .poll(async () => (await button('Jogador 1').boundingBox())!.height)
    .toBeGreaterThan(120);
});
