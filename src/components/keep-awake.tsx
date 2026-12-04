import { useKeepAwake } from 'expo-keep-awake';
import { Platform } from 'react-native';

function NativeKeepAwake() {
  useKeepAwake('sessao-ativa');
  return null;
}

/**
 * Mantém a tela ligada enquanto estiver montado (RNF-07). Fica no menu da sessão,
 * que continua montado por baixo das outras telas da sessão.
 * Na prévia web não faz nada: o navegador pode recusar o pedido e gerar erro.
 */
export function KeepAwake() {
  return Platform.OS === 'web' ? null : <NativeKeepAwake />;
}
