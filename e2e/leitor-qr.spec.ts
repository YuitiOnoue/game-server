import type { Page } from '@playwright/test';
import QRCode from 'qrcode';

import { DEFAULT_PRESET_CONFIG, encodePresetShare } from '../src/domain/preset';
import { expect, test } from './fixtures';
import { createSession, openAppList, openHome, visibleText } from './helpers';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });

async function mockCamera(page: Page, { fallback = false } = {}) {
  await page.addInitScript(
    ({ fallback }) => {
      Object.defineProperty(navigator, 'onLine', {
        get: () => !Reflect.get(window, 'camera-test-offline'),
      });
      const realQuery = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (request) =>
        request.name === ('camera' as PermissionName)
          ? Promise.resolve({ state: 'prompt' } as PermissionStatus)
          : realQuery(request);
      navigator.mediaDevices.getUserMedia = async () => {
        if (!sessionStorage.getItem('camera-test-allowed')) {
          throw new DOMException('A câmera foi recusada', 'NotAllowedError');
        }
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 240;
        const paint = canvas.getContext('2d')!;
        paint.fillRect(0, 0, canvas.width, canvas.height);
        const stream = canvas.captureStream(20);
        const image = new Image();
        let frame = 0;
        const interval = window.setInterval(() => {
          if (!stream.getVideoTracks().some((track) => track.readyState === 'live')) {
            window.clearInterval(interval);
            return;
          }
          const qrImage = sessionStorage.getItem('camera-test-image');
          if (qrImage && qrImage !== image.src) image.src = qrImage;
          if (image.complete && image.naturalWidth) {
            paint.drawImage(image, 0, 0, canvas.width, canvas.height);
          } else {
            paint.fillStyle = frame++ % 2 === 0 ? 'white' : 'black';
            paint.fillRect(0, 0, canvas.width, canvas.height);
          }
        }, 50);
        return stream;
      };
      if (fallback) {
        Reflect.set(window, 'BarcodeDetector', undefined);
        return;
      }
      Reflect.set(
        window,
        'BarcodeDetector',
        class {
          async detect() {
            const text = sessionStorage.getItem('camera-test-qr');
            if (!text) return [];
            if (sessionStorage.getItem('camera-test-hold')) {
              await new Promise<void>((resolve) => {
                Reflect.set(window, 'finishCameraTestRead', resolve);
              });
            }
            const barcode = {
              rawValue: text,
              format: 'qr_code',
              boundingBox: { x: 1, y: 1, width: 50, height: 50 },
            };
            // Quadros com o mesmo texto em posições distintas chegam ao leitor do app.
            return [barcode, { ...barcode, boundingBox: { ...barcode.boundingBox, x: 2 } }];
          }
        },
      );
    },
    { fallback },
  );
}

async function allowCamera(page: Page) {
  await page.evaluate(() => sessionStorage.setItem('camera-test-allowed', '1'));
  await button(page, 'Permitir câmera').click();
}

test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'A câmera é simulada com um stream de canvas no Chromium.',
);

test('lê categoria pela câmera e só grava quando a prévia é salva (RF-08.9)', async ({ page }) => {
  await mockCamera(page);
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  await openAppList(page, 'Dicionário');
  await button(page, 'Adicionar palavras').click();
  await button(page, 'Ler QR code').click();
  await button(page, 'Permitir câmera').click(); // A primeira tentativa é recusada.
  await expect(button(page, 'Permitir câmera')).toBeVisible();
  await allowCamera(page);
  await page.evaluate(() => sessionStorage.setItem('camera-test-qr', 'código inválido'));
  await expect(page.getByRole('alert')).toHaveText(
    'Esse QR code não é de uma categoria do dicionário.',
  );
  await page.evaluate(() => sessionStorage.setItem('camera-test-qr', '# Cinema\nEnsaio ; Dica'));
  await expect(page.getByLabel('Prévia').filter({ visible: true })).toContainText('1 nova');
  await expect(page.getByLabel('Palavras, uma por linha').filter({ visible: true })).toHaveValue(
    '# Cinema\nEnsaio ; Dica',
  );
  await page.goBack();
  const discard = button(page, 'Descartar');
  if (await discard.isVisible()) await discard.click();
  await expect(button(page, /Cinema.*palavra/)).toHaveCount(0);
});

test('importa só um preset com dois eventos de leitura e cancelar conserva a lista (RF-10.7)', async ({
  page,
}) => {
  await mockCamera(page);
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  await openAppList(page, 'Presets');
  await button(page, 'Importar por QR code').click();
  await button(page, 'Cancelar').click();
  await expect(button(page, /Teste de câmera/)).toHaveCount(0);
  await button(page, 'Importar por QR code').click();
  await allowCamera(page);
  const qr = encodePresetShare('Teste de câmera', DEFAULT_PRESET_CONFIG);
  await page.evaluate((text) => sessionStorage.setItem('camera-test-qr', text), qr);
  await expect(page.getByLabel('Nome do jogo').filter({ visible: true })).toHaveValue(
    'Teste de câmera',
  );
  await page.goBack();
  await expect(button(page, /Teste de câmera/)).toHaveCount(1);
  await expect(visibleText(page, 'Teste de câmera (2)')).toHaveCount(0);
});

test.describe('download do leitor web (RF-15.5)', () => {
  test.use({
    ignoredErrors: [
      [/^console: Failed to load resource: net::ERR_INTERNET_DISCONNECTED$/],
      { scope: 'test' },
    ],
  });

  test('informa a necessidade de rede se o download do leitor falhar', async ({ page }) => {
    await mockCamera(page, { fallback: true });
    await page.route('**/zxing_reader.wasm', (route) => route.abort('internetdisconnected'));
    await openHome(page);
    await createSession(page, 'Mesa', ['Ana']);
    await openAppList(page, 'Presets');
    await page.evaluate(() => {
      Reflect.set(window, 'camera-test-offline', true);
      window.dispatchEvent(new Event('offline'));
    });
    expect(await page.evaluate(() => navigator.onLine)).toBe(false);
    await button(page, 'Importar por QR code').click();
    await expect(
      visibleText(page, /Este navegador precisa de internet para ler o QR code/),
    ).toBeVisible();
    await expect(button(page, 'Permitir câmera')).toHaveCount(0);
    await button(page, 'Cancelar').click();
    await expect(button(page, 'Importar por QR code')).toBeVisible();
  });
});

test('voltar com uma leitura pendente preserva a lista de presets (RF-10.7)', async ({ page }) => {
  await mockCamera(page);
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  await openAppList(page, 'Presets');
  await button(page, 'Importar por QR code').click();
  await allowCamera(page);

  const qr = encodePresetShare('Leitura cancelada', DEFAULT_PRESET_CONFIG);
  await page.evaluate((text) => {
    sessionStorage.setItem('camera-test-hold', '1');
    sessionStorage.setItem('camera-test-qr', text);
  }, qr);
  await expect
    .poll(() => page.evaluate(() => typeof Reflect.get(window, 'finishCameraTestRead')))
    .toBe('function');

  await page.goBack();
  await expect(button(page, 'Importar por QR code')).toBeVisible();
  await page.evaluate(async () => {
    Reflect.get(window, 'finishCameraTestRead')();
    // Aguarda os callbacks da leitura e a renderização que uma importação provocaria.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await expect(button(page, 'Importar por QR code')).toBeVisible();
  await page.goto('/presets');
  await expect(button(page, 'Importar por QR code')).toBeVisible();
  await expect(button(page, /Leitura cancelada/)).toHaveCount(0);
});

test('o leitor web já carregado lê sem rede (RF-15.5)', async ({ page }) => {
  await mockCamera(page, { fallback: true });
  await page.route('**/zxing_reader.wasm', (route) =>
    route.fulfill({
      path: require.resolve('zxing-wasm/reader/zxing_reader.wasm'),
      contentType: 'application/wasm',
      headers: {
        'access-control-allow-origin': '*',
        'cross-origin-resource-policy': 'cross-origin',
      },
    }),
  );
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  await openAppList(page, 'Presets');
  const download = page.waitForResponse((response) =>
    response.url().endsWith('/zxing_reader.wasm'),
  );
  await button(page, 'Importar por QR code').click();
  expect((await download).ok()).toBe(true);
  await expect(button(page, 'Permitir câmera')).toBeVisible();
  await page.route('**/zxing_reader.wasm', (route) => route.abort('internetdisconnected'));
  await page.evaluate(() => {
    Reflect.set(window, 'camera-test-offline', true);
    window.dispatchEvent(new Event('offline'));
  });
  const qr = encodePresetShare('QR offline', DEFAULT_PRESET_CONFIG);
  const image = await QRCode.toDataURL(qr, { width: 240 });
  await page.evaluate((data) => sessionStorage.setItem('camera-test-image', data), image);
  await allowCamera(page);
  await expect(page.getByLabel('Nome do jogo').filter({ visible: true })).toHaveValue('QR offline');
});
