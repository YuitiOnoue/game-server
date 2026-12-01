import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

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
