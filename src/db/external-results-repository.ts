import { asc, eq } from 'drizzle-orm';

import { normalizeGameName, type ExternalResult } from '../domain/external-result';
import { externalResults } from './schema';
import { drawMembersQuery, groupMembersByTeam, lastDrawQuery } from './teams-repository';
import type { AppDatabase as Database } from './types';

/** Resultado registrado para o sorteio, se houver (no máximo um, RF-02.10). */
export function resultForDrawQuery(db: Database, drawId: number) {
  return db.select().from(externalResults).where(eq(externalResults.drawId, drawId)).limit(1);
}

/** Resultados de jogos fora do app da sessão, na ordem em que foram registrados (RF-01.8). */
export function sessionExternalResultsQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(externalResults)
    .where(eq(externalResults.sessionId, sessionId))
    .orderBy(asc(externalResults.createdAt), asc(externalResults.id));
}

export type RegisterResultError = 'noDraw' | 'alreadyRegistered' | 'invalidTeam';

/**
 * Registra quem venceu o jogo fora do app no último sorteio da sessão (RF-02.10).
 * `winnerTeam` null = empate. Os times do sorteio ficam guardados com o resultado.
 * Quem chama confere antes que não há partida em andamento.
 */
export function registerExternalResult(
  db: Database,
  sessionId: number,
  input: { gameName: string; winnerTeam: number | null },
): { ok: true; id: number } | { ok: false; error: RegisterResultError } {
  return db.transaction((tx) => {
    const draw = lastDrawQuery(tx, sessionId).get();
    if (!draw) return { ok: false, error: 'noDraw' } as const;
    if (resultForDrawQuery(tx, draw.id).get()) {
      return { ok: false, error: 'alreadyRegistered' } as const;
    }
    const teams = groupMembersByTeam(draw.teamCount, drawMembersQuery(tx, draw.id).all()).map(
      (team) => team.map(({ playerId, name }) => ({ playerId, name })),
    );
    const { winnerTeam } = input;
    if (winnerTeam !== null && !(teams[winnerTeam]?.length > 0)) {
      return { ok: false, error: 'invalidTeam' } as const;
    }
    const row = tx
      .insert(externalResults)
      .values({
        sessionId,
        drawId: draw.id,
        gameName: normalizeGameName(input.gameName),
        winnerTeam,
        teams,
      })
      .returning({ id: externalResults.id })
      .get();
    return { ok: true, id: row.id } as const;
  });
}

/**
 * Desfaz o resultado (RF-02.10). Só vale enquanto o sorteio em que ele foi registrado
 * ainda é o último: depois de um novo sorteio, `drawId` fica nulo e nada é apagado.
 */
export function undoExternalResult(db: Database, sessionId: number): boolean {
  return db.transaction((tx) => {
    const draw = lastDrawQuery(tx, sessionId).get();
    if (!draw) return false;
    const deleted = tx
      .delete(externalResults)
      .where(eq(externalResults.drawId, draw.id))
      .returning({ id: externalResults.id })
      .all();
    return deleted.length > 0;
  });
}

/** Linha do banco no formato do domínio. */
export function toExternalResult(row: {
  gameName: string | null;
  winnerTeam: number | null;
  teams: ExternalResult['teams'];
}): ExternalResult {
  return { gameName: row.gameName, winnerTeam: row.winnerTeam, teams: row.teams };
}
