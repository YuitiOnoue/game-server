import type { GuidedGame } from '../game-guides';
import { competitorLabel, matchTurn, turnLabel, type MatchState } from '../match';
import { playerKey, teamKey, totals, type ScoreKey } from '../scoring';
import type { PlayerId } from '../teams';
import type { CountdownState } from '../timer';
import { DEFAULT_ORDER_VIEW, upcomingTurns, type TurnHolder } from '../turns';
import { lerAndamento, type Andamento } from './espera';
import { lerSorteio, type TelaTimes } from './ferramentas';
import { corDoLobby } from './impostor';
import { lerJogoEscolhido } from './jogo-da-tela';

/** `cor` é a posição da cor do jogador (RF-01.15); a do time sai da chave. */
export type PublicScore = { key: string; name: string; points: number; cor?: number };

/** De quem é a vez para quem vê a tela: dele mesmo, do time inteiro dele ou de outra pessoa. */
export type TurnOwner = 'you' | 'team' | 'other';

export type SharedScoreView =
  | {
      tela: 'partida-compartilhada';
      title: string;
      turn: string;
      /** Ausente quando o host usa um app anterior: a tela trata como a vez de outra pessoa. */
      turnOwner?: TurnOwner;
      /** Só quando a partida mostra a ordem (RF-03.9). */
      next?: { name: string; owner: TurnOwner };
      /** Linha do placar de quem vê: a do jogador ou a do time dele. */
      ownKey?: string;
      scores: PublicScore[];
      timer: { remainingMs: number; endsAt: number | null } | null;
    }
  | {
      tela: 'impostor-placar';
      scores: PublicScore[];
      /** Nome de quem vê, para poder trocá-lo entre as partidas (RF-14.4). */
      nome?: string;
      cor?: number;
      /** Jogo em andamento enquanto a pessoa espera, como na tela `espera`. */
      andamento?: Andamento;
      /** Jogo escolhido pelo host, como na tela `espera` (RF-14.17). */
      jogo?: GuidedGame;
      /** Último sorteio de times, como na tela `espera` (RF-02.11). */
      sorteio?: TelaTimes;
      /** Por que o nome novo foi recusado. */
      erro?: string;
    };

/**
 * Na vez por time, a vez é de todos do time. No rodízio interno, só do jogador da vez, então os
 * colegas continuam vendo o nome dele.
 */
function turnOwner(state: MatchState, { team, player }: TurnHolder, viewer: PlayerId): TurnOwner {
  if (player !== null) return player === viewer ? 'you' : 'other';
  return team !== null && state.turns.members[team]?.includes(viewer) ? 'team' : 'other';
}

function ownScoreKey(state: MatchState, viewer: PlayerId): ScoreKey | undefined {
  const team = (state.teams ?? []).findIndex((members) => members.includes(viewer));
  const key =
    state.config.scoring.by === 'player' ? playerKey(viewer) : team >= 0 ? teamKey(team) : null;
  return state.score.competitors.find((competitor) => competitor === key);
}

/** RF-14.14: os convidados recebem só a projeção pública da partida. */
export function sharedMatchView(
  state: MatchState,
  viewer: PlayerId,
  title: string,
  names: Record<number, string>,
  clock: CountdownState | null,
  now: number,
): Extract<SharedScoreView, { tela: 'partida-compartilhada' }> {
  const sums = totals(state.score);
  const holder = matchTurn(state);
  const nextHolder =
    (state.config.orderView ?? DEFAULT_ORDER_VIEW) === 'hidden'
      ? undefined
      : upcomingTurns(state.turns)[1];
  const nextName = nextHolder && turnLabel(nextHolder, names);
  const ownKey = ownScoreKey(state, viewer);
  return {
    tela: 'partida-compartilhada',
    title,
    turn: turnLabel(holder, names),
    turnOwner: turnOwner(state, holder, viewer),
    ...(nextHolder && nextName
      ? { next: { name: nextName, owner: turnOwner(state, nextHolder, viewer) } }
      : {}),
    ...(ownKey ? { ownKey } : {}),
    scores:
      state.config.table?.score === false
        ? []
        : state.score.competitors.map((key) => ({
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

/** Põe a cor de cada jogador no placar que vai para os aparelhos (RF-01.15). */
export function pintarPlacar<T extends SharedScoreView>(
  tela: T,
  corDe: (id: PlayerId) => number | undefined,
): T {
  const scores = tela.scores.map((score) =>
    score.key.startsWith('t:')
      ? score
      : { ...score, ...corDoLobby(corDe(Number(score.key.replace('p:', '')))) },
  );
  return { ...tela, scores };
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
    scores.push({
      key: score.key,
      name: score.name,
      points: score.points,
      ...corDoLobby(score.cor),
    });
  }
  return scores;
}

function isTurnOwner(value: unknown): value is TurnOwner {
  return value === 'you' || value === 'team' || value === 'other';
}

export function readSharedScore(d: Record<string, unknown>): SharedScoreView | null {
  const scores = readScores(d.scores);
  if (!scores) return null;
  if (d.tela === 'impostor-placar') {
    return {
      tela: d.tela,
      scores,
      ...(typeof d.nome === 'string' ? { nome: d.nome } : {}),
      ...corDoLobby(d.cor),
      ...lerAndamento(d.andamento),
      ...lerJogoEscolhido(d.jogo),
      ...lerSorteio(d.sorteio),
      ...(typeof d.erro === 'string' ? { erro: d.erro } : {}),
    };
  }
  if (
    d.tela !== 'partida-compartilhada' ||
    typeof d.title !== 'string' ||
    typeof d.turn !== 'string'
  )
    return null;
  const { next, timer } = d;
  const match = {
    tela: 'partida-compartilhada' as const,
    title: d.title,
    turn: d.turn,
    ...(isTurnOwner(d.turnOwner) ? { turnOwner: d.turnOwner } : {}),
    ...(isRecord(next) && typeof next.name === 'string' && isTurnOwner(next.owner)
      ? { next: { name: next.name, owner: next.owner } }
      : {}),
    ...(typeof d.ownKey === 'string' ? { ownKey: d.ownKey } : {}),
    scores,
  };
  if (timer === null) return { ...match, timer: null };
  if (
    !isRecord(timer) ||
    (timer.endsAt !== null &&
      (typeof timer.endsAt !== 'number' || !Number.isFinite(timer.endsAt))) ||
    typeof timer.remainingMs !== 'number' ||
    !Number.isFinite(timer.remainingMs) ||
    timer.remainingMs < 0
  )
    return null;
  return { ...match, timer: { remainingMs: timer.remainingMs, endsAt: timer.endsAt } };
}
