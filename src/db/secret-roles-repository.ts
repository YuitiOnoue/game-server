import { asc, eq } from 'drizzle-orm';

import type { Random } from '../domain/random';
import {
  cleanRolesConfig,
  clearRoles,
  dealRoles,
  markSeen,
  revealRoles,
  validateRoles,
  type RolesConfig,
  type RolesConfigError,
  type RolesState,
} from '../domain/secret-roles';
import { nameKey, normalizeName } from '../domain/session';
import { assertSessionOpen } from './open-session';
import { roleGames, roleLists } from './schema';
import { sessionPlayersQuery } from './sessions-repository';
import type { AppDatabase as Database } from './types';

/** Distribuição da sessão e a última configuração usada (RF-07.7). */
export function roleGameQuery(db: Database, sessionId: number) {
  return db
    .select({ state: roleGames.state })
    .from(roleGames)
    .where(eq(roleGames.sessionId, sessionId))
    .limit(1);
}

/** RF-07.2: distribui entre os jogadores da sessão. Uma distribuição em andamento continua. */
export function startRoles(
  db: Database,
  sessionId: number,
  config: RolesConfig,
  /** Partida offline: só no celular do host (RF-14.16). */
  oneDevice = false,
  random: Random = Math.random,
): RolesConfigError | null {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const previous = roleGameQuery(tx, sessionId).get()?.state;
    if (previous?.players.length) return null;
    const players = sessionPlayersQuery(tx, sessionId).all();
    const error = validateRoles(config, players.length);
    if (error) return error;
    const state: RolesState = {
      ...dealRoles(config, players, random, (previous?.deal ?? 0) + 1),
      ...(oneDevice ? { oneDevice } : {}),
    };
    tx.insert(roleGames)
      .values({ sessionId, state })
      .onConflictDoUpdate({ target: roleGames.sessionId, set: { state } })
      .run();
    return null;
  });
}

function update(db: Database, sessionId: number, change: (state: RolesState) => RolesState): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = roleGameQuery(tx, sessionId).get();
    if (!row) return;
    const state = change(row.state);
    if (state === row.state) return;
    tx.update(roleGames).set({ state }).where(eq(roleGames.sessionId, sessionId)).run();
  });
}

/** RF-07.3: o jogador viu a própria função e escondeu. */
export function markRoleSeen(db: Database, sessionId: number, playerId: number): void {
  update(db, sessionId, (state) => markSeen(state, playerId));
}

/** RF-07.8: o convidado viu no próprio aparelho. Um aviso de outra distribuição não vale. */
export function markRoleSeenOnline(
  db: Database,
  sessionId: number,
  playerId: number,
  deal: number,
): void {
  update(db, sessionId, (state) =>
    (state.deal ?? 0) === deal ? markSeen(state, playerId) : state,
  );
}

/** RF-07.6: mostra as funções de todos. */
export function showAllRoles(db: Database, sessionId: number): void {
  update(db, sessionId, revealRoles);
}

/** RF-07.7: encerra a distribuição e guarda a configuração. */
export function endRoles(db: Database, sessionId: number): void {
  update(db, sessionId, clearRoles);
}

/** Listas de funções salvas, globais como as da roleta (RF-07.4). */
export function roleListsQuery(db: Database) {
  return db
    .select({ id: roleLists.id, name: roleLists.name, config: roleLists.config })
    .from(roleLists)
    .orderBy(asc(roleLists.id));
}

/** Salva a lista; um nome que já existe atualiza a lista dele. */
export function saveRoleList(db: Database, name: string, config: RolesConfig): number {
  return db.transaction((tx) => {
    const values = { name: normalizeName(name), config: cleanRolesConfig(config) };
    const same = roleListsQuery(tx)
      .all()
      .find((list) => nameKey(list.name) === nameKey(name));
    if (!same) return tx.insert(roleLists).values(values).returning({ id: roleLists.id }).get().id;
    tx.update(roleLists).set(values).where(eq(roleLists.id, same.id)).run();
    return same.id;
  });
}

export function deleteRoleList(db: Database, id: number): void {
  db.delete(roleLists).where(eq(roleLists.id, id)).run();
}
