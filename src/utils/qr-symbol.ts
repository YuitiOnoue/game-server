import { create } from 'qrcode';

/** O gerador escolhe os segmentos e calcula a capacidade para o nível de correção. */
export function createQrSymbol(value: string, errorCorrectionLevel: 'L' | 'M') {
  try {
    return create(value, { errorCorrectionLevel });
  } catch (error) {
    // Sem uma versão fixa, este erro indica que o texto não cabe nem na versão 40.
    if (
      error instanceof Error &&
      error.message === 'The amount of data is too big to be stored in a QR Code'
    ) {
      return null;
    }
    throw error;
  }
}
