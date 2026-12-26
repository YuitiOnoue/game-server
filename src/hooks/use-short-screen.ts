import { useWindowDimensions } from 'react-native';

/** Abaixo disto, o cartão do segredo e o nome não cabem no tamanho normal com o rodapé fixo. */
const SHORT = 700;
/** Celular deitado: só cabe com o nome ao lado do cartão. */
const LOW = 480;

/**
 * Altura da tela para as telas de segredo (guia de interface, "Passe o celular"): `short` encolhe
 * o cartão, `low` também põe as coisas lado a lado. Letra grande no aparelho conta como tela menor.
 */
export function useShortScreen() {
  const { height, fontScale } = useWindowDimensions();
  const available = height / Math.max(1, fontScale);
  return { short: available < SHORT, low: available < LOW };
}
