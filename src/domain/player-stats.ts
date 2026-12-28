/**
 * Estatísticas por jogador (docs/requisitos/funcionalidades/perfis.md, RF-18.6): partidas,
 * vitórias e empates de cada perfil, a partir do histórico (RF-09).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { gameLabel, resultCredits, type ExternalResult } from './external-result';
import type { FodinhaFinalLives } from './fodinha';
import { FODINHA_LABEL, FREE_MATCH_LABEL, IMPOSTOR_LABEL } from './history';
import { winnersOf, type ImpostorGame } from './impostor';
import { competitorPlayers, type MatchState } from './match';
import { QSE_LABEL, qseWinner, type QseResultRow } from './qse-result';
import { gameKey } from './ranking';
import type { PlayerId } from './teams';

/** Partida encerrada com resultado, no que interessa às estatísticas. */
export type PlayedGame = {
  game: string;
  participants: PlayerId[];
  /** Quem venceu ou, com `draw`, quem empatou na frente. */
  leaders: PlayerId[];
  draw: boolean;
};

export type StatsCount = { played: number; wins: number; draws: number };
export type GameStats = StatsCount & { key: string; game: string };
export type PlayerStats = StatsCount & { games: GameStats[] };

/** Partida de placar; em andamento ou interrompida (RF-05.11) não conta. */
export function playedMatch(state: MatchState, gameName: string | null): PlayedGame | null {
  const { result } = state;
  if (state.status !== 'finished' || !result || result.stopped) return null;
  const playersOf = (keys: MatchState['score']['competitors']) =>
    keys.flatMap((key) => competitorPlayers(key, state));
  return {
    game: gameName ?? FREE_MATCH_LABEL,
    participants:
      state.config.table?.score === false && state.table
        ? state.table.players
        : playersOf(state.score.competitors),
    leaders: playersOf(result.winners),
    draw: !!result.draw,
  };
}

/** Impostor: vence o lado inteiro; o mestre não joga (IMP-07.3). */
export function playedImpostor(game: ImpostorGame): PlayedGame | null {
  if (!game.result) return null;
  return {
    game: IMPOSTOR_LABEL,
    participants: game.participants,
    leaders: winnersOf(game),
    draw: false,
  };
}

/** Resultado de jogo fora do app (RF-02.10). */
export function playedExternal(result: ExternalResult): PlayedGame {
  return {
    game: gameLabel(result),
    participants: result.teams.flat().map((m) => m.playerId),
    leaders: resultCredits(result).map((c) => c.member.playerId),
    draw: result.winnerTeam === null,
  };
}

/** Fodinha: mais vidas vence; empatados na frente ficam com empate (RF-09.4). */
export function playedFodinha(result: {
  lives: readonly FodinhaFinalLives[];
  stopped: boolean;
}): PlayedGame | null {
  if (result.stopped) return null;
  const best = Math.max(...result.lives.map((p) => p.lives));
  const leaders = result.lives.filter((p) => p.lives === best).map((p) => p.playerId);
  return {
    game: FODINHA_LABEL,
    participants: result.lives.map((p) => p.playerId),
    leaders,
    draw: leaders.length > 1,
  };
}

/** Quem sou eu?: vence o 1º lugar (QSE-05.4). */
export function playedQse(placement: readonly QseResultRow[]): PlayedGame {
  const winner = qseWinner(placement);
  return {
    game: QSE_LABEL,
    participants: placement.map((row) => row.playerId),
    leaders: winner ? [winner.playerId] : [],
    draw: false,
  };
}

const emptyCount = (): StatsCount => ({ played: 0, wins: 0, draws: 0 });

/**
 * Soma as partidas por perfil, da mais antiga para a mais recente (o nome do jogo exibido é o
 * da última). `profileOf` liga o jogador da sessão ao perfil. Quem saiu e voltou no meio da
 * partida conta uma vez; partida de uma pessoa só não conta, porque não há de quem vencer.
 */
export function statsByProfile(
  played: readonly PlayedGame[],
  profileOf: ReadonlyMap<PlayerId, number>,
): Map<number, PlayerStats> {
  const profilesOf = (ids: readonly PlayerId[]) =>
    new Set(ids.flatMap((id) => profileOf.get(id) ?? []));
  const byProfile = new Map<number, { total: StatsCount; games: Map<string, GameStats> }>();

  for (const match of played) {
    if (new Set(match.participants).size < 2) continue;
    const leaders = profilesOf(match.leaders);
    const key = gameKey(match.game);
    for (const id of profilesOf(match.participants)) {
      const row = byProfile.get(id) ?? { total: emptyCount(), games: new Map() };
      byProfile.set(id, row);
      const game: GameStats = {
        ...(row.games.get(key) ?? emptyCount()),
        key,
        game: match.game,
      };
      row.games.set(key, game);
      for (const count of [row.total, game]) {
        count.played += 1;
        if (leaders.has(id)) count[match.draw ? 'draws' : 'wins'] += 1;
      }
    }
  }

  return new Map(
    [...byProfile].map(([id, { total, games }]) => [
      id,
      {
        ...total,
        games: [...games.values()].sort(
          (a, b) => b.played - a.played || a.game.localeCompare(b.game, 'pt-BR'),
        ),
      },
    ]),
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Ex.: "5 partidas · 3 vitórias · 1 empate"; sem empate, essa parte não aparece. */
export function formatStats({ played, wins, draws }: StatsCount): string {
  return [
    plural(played, 'partida', 'partidas'),
    plural(wins, 'vitória', 'vitórias'),
    ...(draws > 0 ? [plural(draws, 'empate', 'empates')] : []),
  ].join(' · ');
}
