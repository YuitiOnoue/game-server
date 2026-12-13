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
