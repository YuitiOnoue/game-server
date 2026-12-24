import type { CountdownState } from '@/domain/timer';

/**
 * Ponte entre a tela da partida e a raiz do app, que manda as telas aos aparelhos (IMP-10.6). Fica
 * só na memória.
 */
function criarPonte<T>() {
  let atual: T | null = null;
  const ouvintes = new Set<() => void>();
  return {
    publicar(valor: T | null) {
      atual = valor;
      for (const ouvinte of ouvintes) ouvinte();
    },
    getSnapshot: () => atual,
    subscribe(ouvinte: () => void) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
  };
}

/** Timer da rodada como está na tela do host: de qual partida e rodada, e o estado dele. */
export type TimerImpostor = { gameId: number; round: number; estado: CountdownState };

/** O tempo salvo é o do banco (IMP-08.1). */
export const timerImpostor = criarPonte<TimerImpostor>();

/** Rodada em que o host está na tela da votação aberta (IMP-05.1); `null` fora dela. */
export const votacaoImpostor = criarPonte<{ gameId: number; round: number }>();
