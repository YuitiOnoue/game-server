import type { CountdownState } from '@/domain/timer';

/** Timer da vez como está na tela do host: de qual sessão e vez (`moves`), e o estado dele. */
export type TimerQse = { sessionId: number; moves: number; estado: CountdownState };

let atual: TimerQse | null = null;
const ouvintes = new Set<() => void>();

/**
 * Ponte entre o timer, que vive na tela do jogo, e a raiz do app, que manda as telas aos
 * aparelhos (QSE-07.10). Fica só na memória.
 */
export const timerQse = {
  publicar(timer: TimerQse) {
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
