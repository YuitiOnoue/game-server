import type { Page } from '@playwright/test';

import { DEFAULT_PRESET_CONFIG, encodePresetShare } from '../src/domain/preset';
import { expect, test } from './fixtures';
import { createSession, openAppList, openHome, visibleText } from './helpers';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });

async function mockCamera(page: Page, { offline = false } = {}) {
  await page.addInitScript(
    ({ offline }) => {
      if (offline) {
        Object.defineProperty(navigator, 'onLine', { get: () => false });
        Reflect.set(window, 'BarcodeDetector', undefined);
        return;
      }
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
        canvas.width = 160;
        canvas.height = 120;
        const paint = canvas.getContext('2d')!;
        paint.fillRect(0, 0, 160, 120);
        const stream = canvas.captureStream(20);
        let frame = 0;
        const interval = window.setInterval(() => {
          if (!stream.getVideoTracks().some((track) => track.readyState === 'live')) {
            window.clearInterval(interval);
            return;
          }
          paint.fillStyle = frame++ % 2 === 0 ? 'white' : 'black';
          paint.fillRect(0, 0, 160, 120);
        }, 50);
        return stream;
      };
      Reflect.set(
        window,
        'BarcodeDetector',
        class {
          async detect() {
            const text = sessionStorage.getItem('camera-test-qr');
            if (!text) return [];
            const barcode = {
              rawValue: text,
              format: 'qr_code',
              boundingBox: { x: 1, y: 1, width: 50, height: 50 },
            };
            return [barcode, barcode];
          }
        },
      );
    },
    { offline },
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

test('informa a necessidade de rede no leitor web sem suporte nativo (RF-15.5)', async ({
  page,
}) => {
  await mockCamera(page, { offline: true });
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  await openAppList(page, 'Presets');
  await button(page, 'Importar por QR code').click();
  await expect(
    visibleText(page, /Este navegador precisa de internet para ler o QR code/),
  ).toBeVisible();
  await expect(button(page, 'Permitir câmera')).toHaveCount(0);
  await button(page, 'Cancelar').click();
  await expect(button(page, 'Importar por QR code')).toBeVisible();
});
