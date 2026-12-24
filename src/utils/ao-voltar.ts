import { AppState } from 'react-native';

/** Chama `voltou` quando o app volta ao primeiro plano (RF-14.9). Devolve como parar. */
export function aoVoltar(voltou: () => void): () => void {
  const inscricao = AppState.addEventListener('change', (estado) => {
    if (estado === 'active') voltou();
  });
  return () => inscricao.remove();
}
