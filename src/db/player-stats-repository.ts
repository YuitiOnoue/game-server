import { eq } from 'drizzle-orm';

import {
  playedExternal,
  playedFodinha,
  playedImpostor,
  playedMatch,
  playedQse,
  statsByProfile,
  type PlayedGame,
  type PlayerStats,
} from '../domain/player-stats';
import {
  externalResults,
  fodinhaResults,
  impostorGames,
  matches,
  playerProfiles,
  qseResults,
} from './schema';
import type { AppDatabase as Database } from './types';

/** Tabelas que mudam as estatísticas, para refazer a consulta (useDbQuery). */
export const STATS_TABLES = [
  matches,
  impostorGames,
  externalResults,
  fodinhaResults,
  qseResults,
  playerProfiles,
] as const;

/** Estatísticas de cada perfil (RF-18.6), somando as partidas de todas as sessões salvas. */
export function loadProfileStats(db: Database): Map<number, PlayerStats> {
  const played: { at: Date; game: PlayedGame | null }[] = [
    ...db
      .select()
      .from(matches)
      .where(eq(matches.status, 'finished'))
      .all()
      .map((r) => ({ at: r.finishedAt ?? r.createdAt, game: playedMatch(r.state, r.gameName) })),
    ...db
      .select()
      .from(impostorGames)
      .where(eq(impostorGames.status, 'finished'))
      .all()
      .map((r) => ({ at: r.finishedAt ?? r.createdAt, game: playedImpostor(r.state) })),
    ...db
      .select()
      .from(externalResults)
      .all()
      .map((r) => ({ at: r.createdAt, game: playedExternal(r) })),
    ...db
      .select()
      .from(fodinhaResults)
      .all()
      .map((r) => ({ at: r.createdAt, game: playedFodinha(r) })),
    ...db
      .select()
      .from(qseResults)
      .all()
      .map((r) => ({ at: r.createdAt, game: playedQse(r.placement) })),
  ];
  const profileOf = new Map(
    db
      .select()
      .from(playerProfiles)
      .all()
      .map((r) => [r.playerId, r.profileId]),
  );
  return statsByProfile(
    played.sort((a, b) => a.at.getTime() - b.at.getTime()).flatMap((p) => p.game ?? []),
    profileOf,
  );
}
