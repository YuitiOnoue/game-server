import type { AppDatabase } from '@/db/types';
import { matchByIdQuery } from '@/db/matches-repository';
import { beginTurn, endTurn, markWord, pauseTurn } from '@/db/palavra-proibida-repository';
import { podeJogarProibida, type JogadaProibida } from '@/domain/online/palavra-proibida';
import type { WordOutcome } from '@/domain/palavra-proibida';
import type { PlayerId } from '@/domain/teams';

/** Vez de Palavra proibida com o tempo correndo. */
export type RelogioProibida = {
  matchId: number;
  /** Fim do tempo, no relógio deste aparelho. */
  acabaEm: number;
  /** Quem descreve está com o próprio aparelho: se ele cai, a vez para (PRO-06.6). */
  remoto: boolean;
};

let atual: RelogioProibida | null = null;
const ouvintes = new Set<() => void>();

function definir(relogio: RelogioProibida | null) {
  if (relogio === atual) return;
  atual = relogio;
  for (const ouvinte of ouvintes) ouvinte();
}

/**
 * O relógio fica só na memória: o banco guarda o tempo que faltava na última parada. Por isso,
 * depois de recarregar o app, a vez volta pausada (PRO-03.6).
 */
export const relogioProibida = {
  getSnapshot: () => atual,
  subscribe(ouvinte: () => void) {
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  },
};

const correndo = (matchId: number) => (atual?.matchId === matchId ? atual : null);

function vezAberta(db: AppDatabase, matchId: number) {
  const state = matchByIdQuery(db, matchId).get()?.state;
  const turn = state?.status === 'playing' ? state.proibida?.turn : null;
  return turn && !turn.over ? turn : null;
}

/** PRO-02.2: mostra a primeira palavra e começa o tempo. Falso se não há palavras. */
export function comecarVez(db: AppDatabase, matchId: number, remoto: boolean): boolean {
  if (!beginTurn(db, matchId)) return false;
  continuarVez(db, matchId, remoto);
  return true;
}

export function continuarVez(db: AppDatabase, matchId: number, remoto: boolean): void {
  const turn = vezAberta(db, matchId);
  if (turn && !correndo(matchId)) definir({ matchId, acabaEm: Date.now() + turn.leftMs, remoto });
}

/** PRO-03.6: guarda o tempo que falta e para. */
export function pausarVez(db: AppDatabase, matchId: number): void {
  const relogio = correndo(matchId);
  if (!relogio) return;
  if (vezAberta(db, matchId)) {
    pauseTurn(db, matchId, Math.max(0, relogio.acabaEm - Date.now()));
  }
  definir(null);
}

/** A vez deixou de existir (encerrada, desfeita ou sem quem descrevia). */
export function pararRelogio(): void {
  definir(null);
}

/** PRO-04.1: tempo esgotado. */
export function esgotarVez(db: AppDatabase, matchId: number): void {
  if (!correndo(matchId)) return;
  endTurn(db, matchId);
  definir(null);
}

/**
 * PRO-03: registra a palavra da tela. Se as palavras acabaram, a vez termina e o tempo para. `quem`
 * acertou só existe no jogo sem times (PRO-07.3).
 */
export function marcarPalavra(
  db: AppDatabase,
  matchId: number,
  outcome: WordOutcome,
  quem?: PlayerId,
): void {
  const turn = vezAberta(db, matchId);
  if (!turn) return;
  const relogio = correndo(matchId);
  const leftMs = relogio ? Math.max(0, relogio.acabaEm - Date.now()) : turn.leftMs;
  markWord(db, matchId, outcome, leftMs, Math.random, quem);
  if (relogio && !vezAberta(db, matchId)) definir(null);
}

/** PRO-06: jogada de um jogador pelo próprio aparelho, conferida com as regras (RF-14.13). */
export function jogarProibida(
  db: AppDatabase,
  matchId: number,
  jogador: PlayerId,
  vez: number,
  jogada: JogadaProibida,
): void {
  const state = matchByIdQuery(db, matchId).get()?.state;
  if (!state || !podeJogarProibida(state, jogador, { vez, jogada })) return;
  switch (jogada.tipo) {
    case 'comecar':
      comecarVez(db, matchId, true);
      return;
    case 'continuar':
      continuarVez(db, matchId, true);
      return;
    case 'pausar':
      pausarVez(db, matchId);
      return;
    case 'palavra':
      marcarPalavra(db, matchId, jogada.resultado, jogada.quem);
  }
}
