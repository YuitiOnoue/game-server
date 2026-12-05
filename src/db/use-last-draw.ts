import { players, teamDrawMembers, teamDraws } from './schema';
import {
  drawMembersQuery,
  groupMembersByTeam,
  lastDrawQuery,
  type DrawMember,
  type RankedDrawInfo,
} from './teams-repository';
import type { AppDatabase } from './types';
import { useDbQuery } from './use-db-query';

/** Último sorteio da sessão com os times montados, ou null (RF-02.9). */
export function useLastDraw(
  db: AppDatabase,
  sessionId: number,
): {
  id: number;
  createdAt: Date;
  teams: DrawMember[][];
  /** Só no sorteio ranqueado (RF-02.3). */
  ranked: RankedDrawInfo | null;
} | null {
  return useDbQuery(
    () => {
      const draw = lastDrawQuery(db, sessionId).get();
      if (!draw) return null;
      const members = drawMembersQuery(db, draw.id).all();
      return {
        id: draw.id,
        createdAt: draw.createdAt,
        teams: groupMembersByTeam(draw.teamCount, members),
        ranked:
          draw.rankedGame && draw.teamStrengths
            ? { game: draw.rankedGame, teamStrengths: draw.teamStrengths }
            : null,
      };
    },
    // Renomear ou remover jogadores também altera os times exibidos.
    [teamDraws, teamDrawMembers, players],
    sessionId,
  );
}
