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
