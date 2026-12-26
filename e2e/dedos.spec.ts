import type { CDPSession, Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

type Point = { x: number; y: number; id: number };

/** Toques simultâneos pelo protocolo do Chromium (o Playwright só faz um toque por vez). */
async function touch(
  cdp: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  points: Point[],
) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id })),
  });
}

async function areaCenter(page: Page) {
  const box = (await page.getByTestId('fingers-area').filter({ visible: true }).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('Dedos na tela (RF-13)', () => {
  // Os toques simultâneos usam o protocolo do Chromium (CDP), que o WebKit não tem.
  test.skip(({ browserName }) => browserName !== 'chromium', 'multitoque só pelo CDP do Chromium');
  // Relógio falso: os 3 s com os dedos apoiados passam sem esperar.
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });

  test('numera os dedos depois de 3 segundos, trava o resultado e joga de novo', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, '', ['Ana']);
    await openMenuTab(page, 'Ferramentas');
    await page.getByRole('button', { name: 'Dedos na tela', exact: true }).click();
    await expect(visibleText(page, 'Cada um apoia um dedo na tela.')).toBeVisible();

    const cdp = await page.context().newCDPSession(page);
    const c = await areaCenter(page);
    const a = { x: c.x - 100, y: c.y, id: 1 };
    const b = { x: c.x + 100, y: c.y, id: 2 };
    const d = { x: c.x, y: c.y + 150, id: 3 };

    await touch(cdp, 'touchStart', [a]);
    await expect(visibleText(page, 'Mais um dedo e já dá para sortear.')).toBeVisible();
    await touch(cdp, 'touchStart', [a, b]);
    await expect(visibleText(page, /Segurem…/)).toBeVisible();
    // Um dedo novo recomeça a contagem (RF-13.4).
    await page.clock.runFor(1500);
    await touch(cdp, 'touchStart', [a, b, d]);
    await page.clock.runFor(2000);
    await expect(page.getByLabel(/^Dedo número/)).toHaveCount(0);

    await page.clock.runFor(1500);
    await expect(visibleText(page, 'Resultado travado. Podem tirar os dedos.')).toBeVisible();
    for (const n of [1, 2, 3]) await expect(page.getByLabel(`Dedo número ${n}`)).toHaveCount(1);

    // Os números ficam travados mesmo depois que todos saem (RF-13.7).
    await touch(cdp, 'touchEnd', [a, b]);
    await touch(cdp, 'touchEnd', []);
    await page.clock.runFor(500);
    await expect(page.getByLabel(/^Dedo número/)).toHaveCount(3);
    // Dedos novos não mudam o resultado.
    await touch(cdp, 'touchStart', [a, b]);
    await page.clock.runFor(3500);
    await touch(cdp, 'touchEnd', []);
    for (const n of [1, 2, 3]) await expect(page.getByLabel(`Dedo número ${n}`)).toHaveCount(1);

    await page.getByRole('button', { name: 'Jogar de novo' }).filter({ visible: true }).click();
    await expect(visibleText(page, 'Cada um apoia um dedo na tela.')).toBeVisible();
    await expect(page.getByLabel(/^Dedo/)).toHaveCount(0);
  });

  test('os círculos ficam sob os dedos, inclusive perto da borda de baixo, com o resultado na tela', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, '', ['Ana']);
    await openMenuTab(page, 'Ferramentas');
    await page.getByRole('button', { name: 'Dedos na tela', exact: true }).click();
    await expect(visibleText(page, 'Cada um apoia um dedo na tela.')).toBeVisible();

    const cdp = await page.context().newCDPSession(page);
    const box = (await page.getByTestId('fingers-area').filter({ visible: true }).boundingBox())!;
    const a = { x: box.x + box.width / 2, y: box.y + box.height - 60, id: 1 };
    const b = { x: box.x + 80, y: box.y + box.height / 2, id: 2 };

    await touch(cdp, 'touchStart', [a, b]);
    await page.clock.runFor(3500);
    await expect(visibleText(page, 'Resultado travado. Podem tirar os dedos.')).toBeVisible();

    // RF-13.9: a área dos dedos fica no mesmo lugar e abaixo do botão "Jogar de novo".
    const after = (await page.getByTestId('fingers-area').filter({ visible: true }).boundingBox())!;
    expect(after).toEqual(box);
    const button = (await page
      .getByRole('button', { name: 'Jogar de novo' })
      .filter({ visible: true })
      .boundingBox())!;
    expect(button.y + button.height).toBeLessThanOrEqual(after.y);

    // Cada círculo fica centrado no ponto do dedo (RF-13.2).
    for (const p of [a, b]) {
      const circles = page.getByLabel(/^Dedo número/);
      const centers = await circles.evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }),
      );
      const near = centers.some((c) => Math.abs(c.x - p.x) < 2 && Math.abs(c.y - p.y) < 2);
      expect(near, `círculo em (${p.x}, ${p.y}); centros: ${JSON.stringify(centers)}`).toBe(true);
    }
    await touch(cdp, 'touchEnd', []);
  });
});
