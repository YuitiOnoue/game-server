import { Platform } from 'react-native';

/**
 * Endereços do modo online (RF-14). A sala e a página dos convidados ficam no mesmo Worker da
 * versão web (RF-15.1). Na web, o próprio endereço da página; no app instalado, o publicado.
 * `EXPO_PUBLIC_SALA_URL` troca o endereço da sala no desenvolvimento e nos testes
 * (`npm run sala`, porta 8787).
 */
export const ENDERECO_PUBLICADO = 'https://auxiliar-jogos.yuiti-onoue.workers.dev';

function origemDaPagina(): string {
  return Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.origin
    : ENDERECO_PUBLICADO;
}

/** Endereço HTTP da sala (`/api/sala`). */
export function enderecoSala(): string {
  return process.env.EXPO_PUBLIC_SALA_URL || origemDaPagina();
}

/** Link que o convidado abre (QR code), na rota de convidado da versão web (RF-14.3). */
export function linkConvite(codigo: string): string {
  return `${origemDaPagina()}/s/${codigo}`;
}
