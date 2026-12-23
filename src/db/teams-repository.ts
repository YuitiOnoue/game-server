import { and, asc, desc, eq } from 'drizzle-orm';

import { EMPTY_CONSTRAINTS, type TeamConstraints, type Teams } from '../domain/teams';
import { players, teamDrawMembers, teamDraws, teamDrawSettings } from './schema';
import { assertSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

export type DrawMode = 'random' | 'manual' | 'ranked';

export type DrawSettings = {
  mode: DrawMode;
  sizingBy: 'teamCount' | 'playersPerTeam';
  sizingValue: number;
  constraints: TeamConstraints;
  manualAssignment: Record<number, number>;
  /** Jogo escolhido no modo ranqueado (chave do ranking, RF-02.3.2). */
  rankedGame: string | null;
  /** Força do ranqueado: resultados da sessão ou níveis de uma lista (RF-02.3.5). */
  rankedSource: 'results' | 'levels';
  rankedListId: number | null;
};

export const DEFAULT_DRAW_SETTINGS: DrawSettings = {
  mode: 'random',
  sizingBy: 'teamCount',
  sizingValue: 2,
  constraints: EMPTY_CONSTRAINTS,
  manualAssignment: {},
  rankedGame: null,
  rankedSource: 'results',
  rankedListId: null,
};

/** Configuração salva do sorteio da sessão, ou o padrão se nunca foi salva (RF-02.5). */
export function getDrawSettings(db: Database, sessionId: number): DrawSettings {
  const row = db
    .select()
    .from(teamDrawSettings)
    .where(eq(teamDrawSettings.sessionId, sessionId))
    .get();
  if (!row) return DEFAULT_DRAW_SETTINGS;
  const { sessionId: _ignored, ...settings } = row;
  return settings;
}

/** Salva (ou substitui) a configuração do sorteio da sessão. */
export function saveDrawSettings(db: Database, sessionId: number, settings: DrawSettings): void {
  assertSessionOpen(db, sessionId);
  db.insert(teamDrawSettings)
    .values({ sessionId, ...settings })
    .onConflictDoUpdate({ target: teamDrawSettings.sessionId, set: settings })
    .run();
}

/** Dados do sorteio ranqueado exibidos com os times (RF-02.3). */
export type RankedDrawInfo = { game: string; teamStrengths: number[] };

/**
 * Grava o resultado do sorteio como o último da sessão (RF-02.9).
 * Sorteios anteriores da sessão são descartados. Retorna o id do sorteio.
 */
export function saveDraw(
  db: Database,
  sessionId: number,
  mode: DrawMode,
  teams: Teams,
  ranked?: RankedDrawInfo,
): number {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    tx.delete(teamDraws).where(eq(teamDraws.sessionId, sessionId)).run();
    const draw = tx
      .insert(teamDraws)
      .values({
        sessionId,
        mode,
        teamCount: teams.length,
        rankedGame: ranked?.game ?? null,
        teamStrengths: ranked?.teamStrengths ?? null,
      })
      .returning({ id: teamDraws.id })
      .get();
    const members = teams.flatMap((team, teamIndex) =>
      team.map((playerId, position) => ({ drawId: draw.id, playerId, teamIndex, position })),
    );
    if (members.length > 0) tx.insert(teamDrawMembers).values(members).run();
    return draw.id;
  });
}

/** Último sorteio da sessão (no máximo uma linha). */
export function lastDrawQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(teamDraws)
    .where(eq(teamDraws.sessionId, sessionId))
    .orderBy(desc(teamDraws.createdAt), desc(teamDraws.id))
    .limit(1);
}

/** Jogadores do sorteio com nome, na ordem dos times. */
export function drawMembersQuery(db: Database, drawId: number) {
  return db
    .select({
      teamIndex: teamDrawMembers.teamIndex,
      playerId: players.id,
      name: players.name,
    })
    .from(teamDrawMembers)
    .innerJoin(players, eq(players.id, teamDrawMembers.playerId))
    .where(and(eq(teamDrawMembers.drawId, drawId)))
    .orderBy(asc(teamDrawMembers.teamIndex), asc(teamDrawMembers.position));
}

export type DrawMember = { teamIndex: number; playerId: number; name: string };

/** Agrupa os membros por time. Times que ficaram vazios aparecem como listas vazias. */
export function groupMembersByTeam(
  teamCount: number,
  members: readonly DrawMember[],
): DrawMember[][] {
  const teams: DrawMember[][] = Array.from({ length: teamCount }, () => []);
  for (const member of members) teams[member.teamIndex]?.push(member);
  return teams;
}
