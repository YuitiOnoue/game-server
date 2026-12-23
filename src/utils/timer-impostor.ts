import type { CountdownState } from '@/domain/timer';

/** Timer da rodada como está na tela do host: de qual partida e rodada, e o estado dele. */
export type TimerImpostor = { gameId: number; round: number; estado: CountdownState };

let atual: TimerImpostor | null = null;
const ouvintes = new Set<() => void>();

/**
 * Ponte entre o timer, que vive na tela da partida, e o menu da sessão, que manda as telas aos
 * aparelhos (IMP-10.6). Fica só na memória: o tempo salvo é o do banco (IMP-08.1).
 */
export const timerImpostor = {
  publicar(timer: TimerImpostor) {
    atual = timer;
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
