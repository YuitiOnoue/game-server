import { competitorLabel, matchTurn, turnLabel, type MatchState } from '../match';
import { totals } from '../scoring';
import type { CountdownState } from '../timer';
import { lerAndamento, type Andamento } from './espera';

export type PublicScore = { key: string; name: string; points: number };

export type SharedScoreView =
  | {
      tela: 'partida-compartilhada';
      title: string;
      turn: string;
      scores: PublicScore[];
      timer: { remainingMs: number; endsAt: number | null } | null;
    }
  | {
      tela: 'impostor-placar';
      scores: PublicScore[];
      /** Nome de quem vê, para poder trocá-lo entre as partidas (RF-14.4). */
      nome?: string;
      /** Jogo em andamento enquanto a pessoa espera, como na tela `espera`. */
      andamento?: Andamento;
      /** Por que o nome novo foi recusado. */
      erro?: string;
    };

/** RF-14.14: os convidados recebem só a projeção pública da partida. */
export function sharedMatchView(
  state: MatchState,
  title: string,
  names: Record<number, string>,
  clock: CountdownState | null,
  now: number,
): Extract<SharedScoreView, { tela: 'partida-compartilhada' }> {
  const sums = totals(state.score);
  return {
    tela: 'partida-compartilhada',
    title,
    turn: turnLabel(matchTurn(state), names),
    scores: state.score.competitors.map((key) => ({
      key,
      name: competitorLabel(key, names),
      points: sums[key] ?? 0,
    })),
    timer: !clock
      ? null
      : 'endsAt' in clock
        ? { remainingMs: Math.max(0, clock.endsAt - now), endsAt: clock.endsAt }
        : { remainingMs: clock.leftMs, endsAt: null },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readScores(value: unknown): PublicScore[] | null {
  if (!Array.isArray(value)) return null;
  const scores: PublicScore[] = [];
  for (const score of value) {
    if (
      !isRecord(score) ||
      typeof score.key !== 'string' ||
      typeof score.name !== 'string' ||
      typeof score.points !== 'number' ||
      !Number.isFinite(score.points)
    )
      return null;
    scores.push({ key: score.key, name: score.name, points: score.points });
  }
  return scores;
}

export function readSharedScore(d: Record<string, unknown>): SharedScoreView | null {
  const scores = readScores(d.scores);
  if (!scores) return null;
  if (d.tela === 'impostor-placar') {
    return {
      tela: d.tela,
      scores,
      ...(typeof d.nome === 'string' ? { nome: d.nome } : {}),
      ...lerAndamento(d.andamento),
      ...(typeof d.erro === 'string' ? { erro: d.erro } : {}),
    };
  }
  if (
    d.tela !== 'partida-compartilhada' ||
    typeof d.title !== 'string' ||
    typeof d.turn !== 'string'
  )
    return null;
  const timer = d.timer;
  if (timer === null) return { tela: d.tela, title: d.title, turn: d.turn, scores, timer: null };
  if (
    !isRecord(timer) ||
    (timer.endsAt !== null &&
      (typeof timer.endsAt !== 'number' || !Number.isFinite(timer.endsAt))) ||
    typeof timer.remainingMs !== 'number' ||
    !Number.isFinite(timer.remainingMs) ||
    timer.remainingMs < 0
  )
    return null;
  return {
    tela: d.tela,
    title: d.title,
    turn: d.turn,
    scores,
    timer: { remainingMs: timer.remainingMs, endsAt: timer.endsAt },
  };
}
