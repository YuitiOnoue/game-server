import { and, eq, getTableName, isNotNull, isNull, max, sql } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

import * as remap from '../domain/session-transfer';
import type { MapId } from '../domain/session-transfer';
import {
  BackupError,
  DAMAGED,
  DATABASE_VERSION,
  INSERT_CHUNK,
  exportRow,
  parseTables,
  type Row,
} from './backup';
import { isPlainObject } from './backup-json';
import { linkPlayer } from './profiles-repository';
import * as schema from './schema';
import type { AppDatabase as Database } from './types';

/**
 * Sessão que muda de aparelho quando o host da sala online passa o lugar (RF-14.15). O pacote é
 * só dados, conferidos campo por campo como a cópia de segurança (RF-15.9.3). No novo aparelho
 * a sessão entra ao lado das que já existem: nada é apagado nem trocado.
 */

/** Jogos com uma linha por partida em andamento: a sessão só passa sem nenhuma. */
const RUNNING_TABLES = [schema.fodinhaGames, schema.qseGames, schema.phraseGames] as const;

/** Tabelas que mudam `hasRunningGame`, para refazer a consulta (useDbQuery). */
export const RUNNING_GAME_TABLES = [
  schema.matches,
  schema.impostorGames,
  schema.roleGames,
  schema.secretOrderRounds,
  schema.mostLikelyGames,
  ...RUNNING_TABLES,
];

export function hasRunningGame(db: Database, sessionId: number): boolean {
  const { matches, impostorGames, roleGames, mostLikelyGames } = schema;
  return (
    !!db
      .select({ id: matches.id })
      .from(matches)
      .where(and(eq(matches.sessionId, sessionId), eq(matches.status, 'playing')))
      .get() ||
    !!db
      .select({ id: mostLikelyGames.id })
      .from(mostLikelyGames)
      .where(and(eq(mostLikelyGames.sessionId, sessionId), isNull(mostLikelyGames.finishedAt)))
      .get() ||
    !!db
      .select({ id: impostorGames.id })
      .from(impostorGames)
      .where(and(eq(impostorGames.sessionId, sessionId), eq(impostorGames.status, 'playing')))
      .get() ||
    // Sem jogadores, a linha só guarda a última configuração (RF-07.7).
    !!db
      .select({ state: roleGames.state })
      .from(roleGames)
      .where(eq(roleGames.sessionId, sessionId))
      .get()?.state.players.length ||
    !!db
      .select({ id: schema.secretOrderRounds.id })
      .from(schema.secretOrderRounds)
      .where(
        and(
          eq(schema.secretOrderRounds.sessionId, sessionId),
          isNull(schema.secretOrderRounds.finishedAt),
        ),
      )
      .get() ||
    RUNNING_TABLES.some(
      (table) =>
        !!db
          .select({ id: table.sessionId })
          .from(table)
          .where(eq(table.sessionId, sessionId))
          .get(),
    )
  );
}

/** Tabelas que vão com a sessão, na ordem de gravação: quem é referenciado vem antes. */
export const TRANSFER_TABLES: readonly SQLiteTable[] = [
  schema.sessions,
  schema.playerColors,
  schema.players,
  schema.teamDrawSettings,
  schema.teamDraws,
  schema.teamDrawMembers,
  schema.customDice,
  schema.diceSelections,
  schema.diceRolls,
  schema.matches,
  schema.impostorSettings,
  schema.impostorGames,
  schema.impostorWords,
  schema.groupWords,
  schema.externalResults,
  schema.counterTypes,
  schema.timerStates,
  schema.wheelLists,
  schema.wheelStates,
  schema.fodinhaResults,
  schema.characterDrawSettings,
  schema.characterDraws,
  schema.phraseResults,
  schema.mostLikelyGames,
  schema.qseResults,
  schema.secretOrderRounds,
  schema.roleGames,
];

/**
 * Tabelas que ficam: as listas e preferências do aparelho, o que só aponta para elas e os jogos
 * em andamento. O perfil de cada jogador é ligado pelo nome no novo aparelho (RF-18.2).
 */
export const NOT_TRANSFERRED: readonly SQLiteTable[] = [
  schema.profiles,
  schema.playerProfiles,
  schema.presets,
  schema.dictionaryWords,
  schema.dictionaryDraws,
  schema.mostLikelyQuestions,
  schema.appSettings,
  schema.characterLists,
  schema.roleLists,
  ...RUNNING_TABLES,
];

export type SessionPackage = { banco: number; tabelas: Record<string, Row[]> };

/** Lê a sessão inteira, pronta para virar JSON. */
export function exportSession(db: Database, sessionId: number): SessionPackage {
  const tabelas: Record<string, Row[]> = {};
  for (const table of TRANSFER_TABLES) {
    let rows: Row[];
    if (table === schema.sessions) {
      rows = db.select().from(schema.sessions).where(eq(schema.sessions.id, sessionId)).all();
    } else if (table === schema.teamDrawMembers) {
      const draws = db
        .select({ id: schema.teamDraws.id })
        .from(schema.teamDraws)
        .where(eq(schema.teamDraws.sessionId, sessionId))
        .all();
      rows = draws.flatMap(({ id }) =>
        db.select().from(schema.teamDrawMembers).where(eq(schema.teamDrawMembers.drawId, id)).all(),
      );
    } else if (table === schema.secretOrderRounds) {
      rows = db
        .select()
        .from(schema.secretOrderRounds)
        .where(
          and(
            eq(schema.secretOrderRounds.sessionId, sessionId),
            isNotNull(schema.secretOrderRounds.finishedAt),
          ),
        )
        .all();
    } else if (table === schema.mostLikelyGames) {
      rows = db
        .select()
        .from(schema.mostLikelyGames)
        .where(
          and(
            eq(schema.mostLikelyGames.sessionId, sessionId),
            isNotNull(schema.mostLikelyGames.finishedAt),
          ),
        )
        .all();
    } else {
      const { sessionId: column } = table as typeof schema.players;
      rows = db.select().from(table).where(eq(column, sessionId)).all() as Row[];
    }
    tabelas[getTableName(table)] = rows.map(exportRow);
  }
  return { banco: DATABASE_VERSION, tabelas };
}

/** O pacote veio de um app mais novo que esta página. */
export class NewerSessionError extends Error {}

function highestId(
  db: Database,
  table:
    | typeof schema.sessions
    | typeof schema.players
    | typeof schema.teamDraws
    | typeof schema.customDice
    | typeof schema.wheelLists,
): number {
  return (
    db
      .select({ value: max(table.id) })
      .from(table)
      .get()?.value ?? 0
  );
}

/**
 * Confere e grava a sessão recebida, numa transação só: se algo falhar, nada muda. Devolve o id
 * dela neste aparelho e a troca de ids dos jogadores.
 */
export function importSession(
  db: Database,
  data: unknown,
  now = new Date(),
): { sessionId: number; playerId: MapId } {
  if (!isPlainObject(data) || !Number.isSafeInteger(data.banco) || (data.banco as number) < 1) {
    throw new BackupError(DAMAGED, 'pacote');
  }
  const banco = data.banco as number;
  if (banco > DATABASE_VERSION) throw new NewerSessionError();
  const rows = parseTables(data.tabelas, banco, TRANSFER_TABLES);
  const of = <T extends SQLiteTable>(table: T) =>
    (rows.get(table) ?? []) as unknown as T['$inferSelect'][];

  const [session, ...others] = of(schema.sessions);
  const draws = new Set(of(schema.teamDraws).map((d) => d.id));
  if (
    !session ||
    others.length > 0 ||
    session.status !== 'open' ||
    of(schema.players).length === 0 ||
    of(schema.matches).some((m) => m.status === 'playing') ||
    of(schema.impostorGames).some((g) => g.status === 'playing') ||
    of(schema.roleGames).some((g) => g.state.players.length > 0) ||
    of(schema.secretOrderRounds).some(
      (round) => !round.finishedAt || round.state.phase !== 'fim',
    ) ||
    of(schema.mostLikelyGames).some(
      (game) => !game.finishedAt || game.state.phase !== 'finished',
    ) ||
    of(schema.teamDrawMembers).some((m) => !draws.has(m.drawId)) ||
    TRANSFER_TABLES.some((table) =>
      (rows.get(table) ?? []).some((r) => 'sessionId' in r && r.sessionId !== session.id),
    )
  ) {
    throw new BackupError(DAMAGED, 'sessão');
  }

  return db.transaction((tx) => {
    // Somar o maior id daqui mantém os ids distintos entre si e dos que já existem.
    const shift =
      (by: number): MapId =>
      (id) =>
        id + by;
    const { playerColors, playerProfiles } = schema;
    const colored = tx
      .select({ value: max(playerColors.playerId) })
      .from(playerColors)
      .get();
    const linked = tx
      .select({ value: max(playerProfiles.playerId) })
      .from(playerProfiles)
      .get();
    const player = shift(
      Math.max(highestId(tx, schema.players), colored?.value ?? 0, linked?.value ?? 0),
    );
    const draw = shift(highestId(tx, schema.teamDraws));
    const die = shift(highestId(tx, schema.customDice));
    const list = shift(highestId(tx, schema.wheelLists));
    const sessionId = highestId(tx, schema.sessions) + 1;

    const insert = <T extends SQLiteTable>(
      table: T,
      convert: (row: T['$inferSelect']) => Partial<T['$inferSelect']>,
    ) => {
      const list = of(table).map((row) => ({ ...(row as object), ...convert(row) }));
      for (let i = 0; i < list.length; i += INSERT_CHUNK) {
        tx.insert(table)
          .values(list.slice(i, i + INSERT_CHUNK) as never)
          .run();
      }
    };
    // Sem id: o banco daqui numera a linha, que ninguém referencia.
    const own = { id: undefined, sessionId };

    insert(schema.sessions, (r) => ({
      id: sessionId,
      lastOpenedAt: now,
      // Os presets são do outro aparelho; os jogos sem preset têm o mesmo valor em todos.
      lastGame: r.lastGame !== null && r.lastGame > 0 ? null : r.lastGame,
    }));
    // As cores vão antes dos jogadores: sem elas, o gatilho do banco daria cores novas.
    insert(playerColors, (r) => ({ sessionId, playerId: player(r.playerId) }));
    insert(schema.players, (r) => ({ sessionId, id: player(r.id) }));
    insert(schema.teamDrawSettings, (r) => ({
      sessionId,
      // A lista de níveis é do outro aparelho.
      rankedSource: 'results' as const,
      rankedListId: null,
      constraints: remap.mapConstraints(r.constraints, player),
      manualAssignment: remap.mapAssignment(r.manualAssignment, player),
    }));
    insert(schema.teamDraws, (r) => ({ sessionId, id: draw(r.id) }));
    insert(schema.teamDrawMembers, (r) => ({
      drawId: draw(r.drawId),
      playerId: player(r.playerId),
    }));
    insert(schema.customDice, (r) => ({ sessionId, id: die(r.id) }));
    insert(schema.diceSelections, (r) => ({
      sessionId,
      counts: remap.mapDiceSelection(r.counts, die),
    }));
    insert(schema.diceRolls, (r) => ({ ...own, groups: remap.mapRollGroups(r.groups, player) }));
    insert(schema.matches, (r) => ({
      ...own,
      presetId: null,
      state: remap.mapMatchPlayers(r.state, player),
    }));
    insert(schema.impostorSettings, (r) => ({
      sessionId,
      config: remap.mapImpostorConfig(r.config, player),
      nextConfig: null,
    }));
    insert(schema.impostorGames, (r) => ({
      ...own,
      state: remap.mapImpostorPlayers(r.state, player),
    }));
    insert(schema.impostorWords, (r) => ({
      ...own,
      authorId: r.authorId === null ? null : player(r.authorId),
    }));
    insert(schema.groupWords, () => own);
    insert(schema.externalResults, (r) => ({
      ...own,
      drawId: r.drawId === null ? null : draw(r.drawId),
      teams: r.teams.map((team) => remap.mapPlayerRows(team, player)),
    }));
    insert(schema.counterTypes, (r) => ({
      ...own,
      entries: remap.mapCounterEntries(r.entries, player),
    }));
    // Só a configuração: um relógio que corria no outro aparelho não continua aqui.
    insert(schema.timerStates, () => ({
      sessionId,
      turnLeftMs: null,
      clock: null,
      chessClock: null,
    }));
    insert(schema.wheelLists, (r) => ({ sessionId, id: list(r.id) }));
    insert(schema.wheelStates, (r) => ({
      sessionId,
      source: remap.mapWheelSource(r.source, list),
    }));
    insert(schema.fodinhaResults, (r) => ({ ...own, lives: remap.mapPlayerRows(r.lives, player) }));
    insert(schema.characterDrawSettings, (r) => ({
      sessionId,
      listId: null,
      excluded: r.excluded.map(player),
    }));
    insert(schema.characterDraws, (r) => ({
      sessionId,
      results: remap.mapPlayerRows(r.results, player),
    }));
    insert(schema.secretOrderRounds, (row) => ({
      ...own,
      state: {
        ...row.state,
        players: row.state.players.map((p) => ({ ...p, id: player(p.id) })),
        ...(row.state.online && {
          online: { ...row.state.online, seen: row.state.online.seen.map(player) },
        }),
      },
    }));
    insert(schema.phraseResults, (r) => ({
      ...own,
      players: remap.mapPhrasePlayers(r.players, player),
      pearls: remap.mapPearls(r.pearls, player),
    }));
    insert(schema.mostLikelyGames, (row) => ({
      ...own,
      hostId: player(row.hostId),
      state: {
        ...row.state,
        contributions: [],
        players: row.state.players.map((p) => ({ ...p, id: player(p.id) })),
        scores: row.state.scores.map((p) => ({ ...p, id: player(p.id) })),
        results: row.state.results.map((r) => ({
          ...r,
          leaders: r.leaders.map(player),
          ...(r.mode === 'open' && {
            totals: r.totals.map((p) => ({ ...p, id: player(p.id) })),
            scorers: r.scorers.map(player),
          }),
        })),
      },
    }));

    insert(schema.qseResults, (r) => ({
      ...own,
      placement: remap.mapPlayerRows(r.placement, player),
    }));
    insert(schema.roleGames, () => ({ sessionId }));

    for (const { id, name } of of(schema.players)) {
      linkPlayer(tx, sessionId, { id: player(id), name });
    }
    // As cores guardam ids de quem já saiu, que podem ser maiores que os dos presentes.
    tx.run(sql`UPDATE sqlite_sequence
      SET seq = MAX(seq, COALESCE((SELECT MAX(player_id) FROM player_colors), 0))
      WHERE name = 'players'`);
    return { sessionId, playerId: player };
  });
}
