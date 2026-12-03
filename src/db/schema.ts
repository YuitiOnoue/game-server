import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

import { EMPTY_CONSTRAINTS, type TeamConstraints } from '../domain/teams';

export const sessions = sqliteTable('sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  /** 'open' = aberta; 'archived' = encerrada, somente consulta (RF-01.5). */
  status: text('status', { enum: ['open', 'archived'] })
    .notNull()
    .default('open'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
  /**
   * Última vez que a sessão foi aberta. A sessão aberta mais recente é a ativa (RF-01.11).
   * Nulo em sessões que nunca foram abertas depois de criadas.
   */
  lastOpenedAt: integer('last_opened_at', { mode: 'timestamp_ms' }),
});

export const players = sqliteTable(
  'players',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Ordem do jogador na sessão (RF-01.2). */
    position: integer('position').notNull(),
  },
  (table) => [
    index('players_session_idx').on(table.sessionId),
    uniqueIndex('players_session_name_unique').on(table.sessionId, table.name),
  ],
);

export type Session = typeof sessions.$inferSelect;
export type Player = typeof players.$inferSelect;

/** Configuração do sorteio salva por sessão, inclusive as restrições (RF-02.5). */
export const teamDrawSettings = sqliteTable('team_draw_settings', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  mode: text('mode', { enum: ['random', 'manual'] })
    .notNull()
    .default('random'),
  sizingBy: text('sizing_by', { enum: ['teamCount', 'playersPerTeam'] })
    .notNull()
    .default('teamCount'),
  sizingValue: integer('sizing_value').notNull().default(2),
  constraints: text('constraints', { mode: 'json' })
    .$type<TeamConstraints>()
    .notNull()
    .default(EMPTY_CONSTRAINTS),
  /** Rascunho do modo manual: jogador → índice do time. */
  manualAssignment: text('manual_assignment', { mode: 'json' })
    .$type<Record<number, number>>()
    .notNull()
    .default({}),
});

/** Sorteio de times realizado. Só o último de cada sessão é mantido (RF-02.9). */
export const teamDraws = sqliteTable(
  'team_draws',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    mode: text('mode', { enum: ['random', 'manual'] }).notNull(),
    teamCount: integer('team_count').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('team_draws_session_idx').on(table.sessionId)],
);

/**
 * Jogadores de cada time do sorteio. Remover um jogador da sessão o tira do time
 * (ON DELETE CASCADE), mantendo o restante do sorteio (RF-01.7).
 */
export const teamDrawMembers = sqliteTable(
  'team_draw_members',
  {
    drawId: integer('draw_id')
      .notNull()
      .references(() => teamDraws.id, { onDelete: 'cascade' }),
    playerId: integer('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    teamIndex: integer('team_index').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [primaryKey({ columns: [table.drawId, table.playerId] })],
);

export type TeamDrawSettings = typeof teamDrawSettings.$inferSelect;
