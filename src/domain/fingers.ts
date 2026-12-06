/**
 * Dedos na tela (RF-13): com 2 ou mais dedos parados por 3 segundos (nenhum entra
 * nem sai), numera os dedos em ordem aleatória. Regras puras, sem toque nem relógio:
 * a tela informa os dedos apoiados e a hora.
 */
import type { Random } from './random';

export const MIN_FINGERS = 2;
export const HOLD_MS = 3000;

export type FingersState =
  /** Esperando 2 ou mais dedos. */
  | { phase: 'waiting' }
  /** RF-13.3/13.4: contando desde `startedAt` com os dedos `ids`. */
  | { phase: 'counting'; startedAt: number; ids: readonly string[] }
  /** RF-13.7: números travados na tela até tocarem em "Jogar de novo". */
  | { phase: 'done'; numbers: Readonly<Record<string, number>> };

export const INITIAL_FINGERS: FingersState = { phase: 'waiting' };

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Atualiza o estado quando o conjunto de dedos apoiados muda (RF-13.4: um dedo que
 * entra ou sai recomeça a contagem). Depois de numerar, o resultado fica travado:
 * dedos que entram ou saem não mudam nada, e só "Jogar de novo" volta ao início
 * (RF-13.7, com `INITIAL_FINGERS`).
 */
export function fingersChanged(
  state: FingersState,
  ids: readonly string[],
  now: number,
): FingersState {
  if (state.phase === 'done') return state;
  if (ids.length < MIN_FINGERS) return INITIAL_FINGERS;
  if (state.phase === 'counting' && sameSet(state.ids, ids)) return state;
  return { phase: 'counting', startedAt: now, ids: [...ids] };
}

/** Fração da contagem já cumprida, de 0 a 1 (RF-13.4). */
export function holdProgress(state: FingersState, now: number): number {
  if (state.phase === 'done') return 1;
  if (state.phase === 'waiting') return 0;
  return Math.min(1, Math.max(0, (now - state.startedAt) / HOLD_MS));
}

/** RF-13.3: ao fim dos 3 segundos, numera os dedos em ordem aleatória (1, 2, 3…). */
export function fingersTick(state: FingersState, now: number, random: Random): FingersState {
  if (state.phase !== 'counting' || now - state.startedAt < HOLD_MS) return state;
  const order = [...state.ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { phase: 'done', numbers: Object.fromEntries(order.map((id, i) => [id, i + 1])) };
}
