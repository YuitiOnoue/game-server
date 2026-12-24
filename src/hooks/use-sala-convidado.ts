import { useEffect, useState, useSyncExternalStore } from 'react';

import { aoVoltar } from '@/utils/ao-voltar';
import { SalaConvidado, chaveDoAparelho, type EstadoConvidado } from '@/utils/sala-convidado';

/**
 * Conexão do convidado com a sala do código dado (RF-14.3). Reconecta quando a rede volta e
 * quando a página volta a aparecer; `entrarDeNovo` recomeça depois de um fim (ex.: desligado).
 */
export function useSalaConvidado(codigo: string): {
  estado: EstadoConvidado;
  sala: SalaConvidado;
  entrarDeNovo: () => void;
} {
  const [sala] = useState(() => new SalaConvidado(codigo, chaveDoAparelho()));
  const estado = useSyncExternalStore(sala.subscribe, sala.getSnapshot, sala.getSnapshot);

  useEffect(() => {
    sala.iniciar();
    const pararDeOuvir = aoVoltar(() => sala.reconectarAgora());
    return () => {
      pararDeOuvir();
      sala.parar();
    };
  }, [sala]);

  return { estado, sala, entrarDeNovo: () => sala.iniciar() };
}
