import { useEffect, useState } from 'react';

let decoder: Promise<void> | undefined;

async function loadDecoder() {
  // A entrada ponyfill preserva o BarcodeDetector global durante o carregamento.
  const { prepareZXingModule, purgeZXingModule, ZXING_WASM_VERSION } =
    await import('barcode-detector/ponyfill');
  // Usa a mesma origem e a mesma versão que o decodificador da câmera do Expo (RF-15.11).
  const url = `https://fastly.jsdelivr.net/npm/zxing-wasm@${ZXING_WASM_VERSION}/dist/reader/zxing_reader.wasm`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Não deu para baixar o decodificador de QR code.');
  const wasmBinary = await response.arrayBuffer();
  try {
    await prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true });
  } catch (error) {
    // O decodificador que a câmera do Expo usa guarda também as tentativas que falharam.
    purgeZXingModule();
    throw error;
  }
}

export function useQrDecoder(focused: boolean): string | null {
  const needsFallback = typeof Reflect.get(globalThis, 'BarcodeDetector') !== 'function';
  const [status, setStatus] = useState<string | null>('Carregando o leitor de QR code…');

  useEffect(() => {
    if (!focused || !needsFallback) return;

    let active = true;
    let ready = false;
    const prepare = () => {
      if (ready) return;
      setStatus('Carregando o leitor de QR code…');
      decoder ??= loadDecoder().catch((error: unknown) => {
        decoder = undefined;
        throw error;
      });
      void decoder.then(
        () => {
          if (!active) return;
          ready = true;
          setStatus(null);
        },
        () => {
          if (!active) return;
          setStatus(
            navigator.onLine
              ? 'Não deu para carregar o leitor de QR code. Confira a conexão e tente novamente.'
              : 'Este navegador precisa de internet para ler o QR code. Conecte-se e volte ao leitor.',
          );
        },
      );
    };

    prepare();
    window.addEventListener('online', prepare);
    return () => {
      active = false;
      window.removeEventListener('online', prepare);
    };
  }, [focused, needsFallback]);

  return needsFallback ? status : null;
}
