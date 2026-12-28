/**
 * Troca dos ids guardados nos JSON de uma sessão que muda de aparelho (RF-14.15). No banco do
 * novo host, os jogadores ganham ids novos para não se confundirem com os de outras sessões.
 * TypeScript puro: a leitura e a gravação ficam em `src/db/session-transfer.ts`.
 */
import type { PhrasePearl, PhrasePlayer } from './adivinhe-a-frase';
import type { CounterEntry } from './counters';
import type { DiceSelection, RollGroup } from './dice';
import type { ImpostorConfig, ImpostorGame } from './impostor';
import type { MatchState } from './match';
import type { Top5Game, Top5Phase } from './meu-top-5';
import { playerKey, type ScoreKey } from './scoring';
import type { StopRound } from './stop';
import type { TeamConstraints } from './teams';
import type { WheelSource } from './wheel';

export type MapId = (id: number) => number;

const orNull = (id: number | null, to: MapId) => (id === null ? null : to(id));

function mapKeys<V>(record: Record<number, V>, to: MapId): Record<number, V> {
  return Object.fromEntries(Object.entries(record).map(([id, value]) => [to(Number(id)), value]));
}

/** "p:<id>" muda de id; "t:<índice>" fica como está. */
function mapScoreKey(key: ScoreKey, to: MapId): ScoreKey {
  return key.startsWith('p:') ? playerKey(to(Number(key.slice(2)))) : key;
}

function mapTop5Phase(phase: Top5Phase, to: MapId): Top5Phase {
  switch (phase.kind) {
    case 'writing':
      return { ...phase, lists: mapKeys(phase.lists, to) };
    case 'guessing':
      return { ...phase, guesses: mapKeys(phase.guesses, to) };
    case 'reveal':
      return {
        ...phase,
        guesses: mapKeys(phase.guesses, to),
        points: mapKeys(phase.points, to),
      };
    case 'skipped':
      return phase;
  }
}

function mapTop5(game: Top5Game, to: MapId): Top5Game {
  return {
    ...game,
    ...(game.circle && { circle: game.circle.map(to) }),
    deals: game.deals.map((deal) => ({
      ...deal,
      playerId: to(deal.playerId),
      authorId: to(deal.authorId),
    })),
    phase: mapTop5Phase(game.phase, to),
  };
}

function mapStopRound(round: StopRound, to: MapId): StopRound {
  const { answers, pending, stoppedBy } = round;
  return {
    ...round,
    marks: round.marks.map((m) => mapKeys(m, to)),
    ...(answers && { answers: mapKeys(answers, to) }),
    ...(pending && { pending: pending.map(to) }),
    ...(stoppedBy !== undefined && { stoppedBy: orNull(stoppedBy, to) }),
  };
}

function mapValues(
  v: Record<string, Record<string, number>>,
  map: (values: Record<string, number>) => Record<string, number>,
) {
  return Object.fromEntries(Object.entries(v).map(([k, row]) => [k, map(row)]));
}
type MatchCore = NonNullable<MatchState['undo']>['previous'];

function mapMatchCore<T extends MatchCore>(state: T, to: MapId): T {
  const key = (k: ScoreKey) => mapScoreKey(k, to);
  const points = (record: Record<ScoreKey, number>) =>
    Object.fromEntries(Object.entries(record).map(([k, value]) => [key(k), value]));
  // Por time, a ordem e os eliminados são índices de time, não jogadores.
  const seats = (ids: number[]) => (state.turns.unit === 'player' ? ids.map(to) : ids);
  return {
    ...state,
    ...(state.table
      ? {
          table: {
            ...state.table,
            players: state.table.players.map(to),
            eliminated: state.table.eliminated.map(key),
            values: mapValues(state.table.values, points),
            start: mapValues(state.table.start, points),
            rounds: state.table.rounds.map((r) => ({
              values: mapValues(r.values, points),
              changes: mapValues(r.changes, points),
              eliminated: r.eliminated.map(key),
            })),
          },
        }
      : {}),
    turns: {
      ...state.turns,
      order: seats(state.turns.order),
      eliminated: seats(state.turns.eliminated),
      members: state.turns.members.map((team) => team.map(to)),
    },
    score: {
      competitors: state.score.competitors.map(key),
      rounds: state.score.rounds.map(points),
      initial: points(state.score.initial),
      frozen: state.score.frozen.map(key),
    },
    result: state.result && { ...state.result, winners: state.result.winners.map(key) },
    dismissedVictory: state.dismissedVictory && state.dismissedVictory.map(key),
    ...(state.departed && { departed: mapKeys(state.departed, to) }),
    ...(state.teams && { teams: state.teams.map((team) => team.map(to)) }),
    ...(state.top5 && { top5: mapTop5(state.top5, to) }),
    ...(state.stop?.round && {
      stop: {
        ...state.stop,
        round: mapStopRound(state.stop.round, to),
      },
    }),
  };
}

export function mapMatchPlayers(state: MatchState, to: MapId): MatchState {
  return {
    ...mapMatchCore(state, to),
    undo: state.undo && { ...state.undo, previous: mapMatchCore(state.undo.previous, to) },
  };
}

export function mapImpostorConfig(config: ImpostorConfig, to: MapId): ImpostorConfig {
  return { ...config, masterId: orNull(config.masterId ?? null, to) };
}

export function mapImpostorPlayers(game: ImpostorGame, to: MapId): ImpostorGame {
  return {
    ...game,
    config: mapImpostorConfig(game.config, to),
    participants: game.participants.map(to),
    word: { ...game.word, authorId: orNull(game.word.authorId, to) },
    impostors: game.impostors.map(to),
    eliminated: game.eliminated.map(to),
    guessingId: orNull(game.guessingId, to),
    starterId: orNull(game.starterId, to),
    notice: game.notice && { ...game.notice, playerId: orNull(game.notice.playerId, to) },
    result: game.result && {
      ...game.result,
      ...(game.result.guesserId !== undefined && { guesserId: to(game.result.guesserId) }),
    },
    ...(game.seen && { seen: game.seen.map(to) }),
    ...(game.pendingGuess && {
      pendingGuess: { ...game.pendingGuess, playerId: to(game.pendingGuess.playerId) },
    }),
    ...(game.names && { names: mapKeys(game.names, to) }),
    ...(game.ballots && {
      ballots: Object.fromEntries(
        Object.entries(game.ballots).map(([voter, target]) => [to(Number(voter)), to(target)]),
      ),
    }),
    ...(game.previous && { previous: mapImpostorPlayers(game.previous, to) }),
  };
}

export function mapConstraints(constraints: TeamConstraints, to: MapId): TeamConstraints {
  return {
    fixed: mapKeys(constraints.fixed, to),
    together: constraints.together.map((group) => group.map(to)),
    apart: constraints.apart.map((group) => group.map(to)),
  };
}

export const mapAssignment = (assignment: Record<number, number>, to: MapId) =>
  mapKeys(assignment, to);

export function mapRollGroups(groups: RollGroup[], to: MapId): RollGroup[] {
  return groups.map((g) => (g.playerIds ? { ...g, playerIds: g.playerIds.map(to) } : g));
}

/** O contador de um jogador tem o id dele também no nome do contador ("p<id>"). */
export function mapCounterEntries(entries: CounterEntry[], to: MapId): CounterEntry[] {
  return entries.map((entry) => ({
    ...entry,
    ...(entry.playerId !== undefined && {
      id: `p${to(entry.playerId)}`,
      playerId: to(entry.playerId),
    }),
    ...(entry.memberIds && { memberIds: entry.memberIds.map((id) => orNull(id, to)) }),
  }));
}

export function mapPhrasePlayers(players: PhrasePlayer[], to: MapId): PhrasePlayer[] {
  return players.map((p) => ({ ...p, id: to(p.id) }));
}

export function mapPearls(pearls: PhrasePearl[], to: MapId): PhrasePearl[] {
  return pearls.map((p) => ({ ...p, turnId: to(p.turnId), authorId: to(p.authorId) }));
}

export function mapPlayerRows<T extends { playerId: number }>(rows: T[], to: MapId): T[] {
  return rows.map((row) => ({ ...row, playerId: to(row.playerId) }));
}

/** Quantidade de cada dado: os personalizados são "custom:<id>". */
export function mapDiceSelection(selection: DiceSelection, dieTo: MapId): DiceSelection {
  return Object.fromEntries(
    Object.entries(selection).map(([key, count]) => [
      key.startsWith('custom:') ? `custom:${dieTo(Number(key.slice(7)))}` : key,
      count,
    ]),
  );
}

export function mapWheelSource(source: WheelSource, listTo: MapId): WheelSource {
  return source.startsWith('list:') ? `list:${listTo(Number(source.slice(5)))}` : source;
}
