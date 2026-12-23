import { and, asc, eq } from 'drizzle-orm';

import { listSource, normalizeWheelList, type WheelSource } from '../domain/wheel';
import { wheelLists, wheelStates } from './schema';
import { assertSessionOpen, isSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

/** Listas da roleta da sessão, na ordem de criação (RF-06.3). */
export function wheelListsQuery(db: Database, sessionId: number) {
  return db
    .select({ id: wheelLists.id, name: wheelLists.name, options: wheelLists.options })
    .from(wheelLists)
    .where(eq(wheelLists.sessionId, sessionId))
    .orderBy(asc(wheelLists.createdAt), asc(wheelLists.id));
}

type WheelListInput = { name: string; options: readonly string[] };

/** Cria a lista e passa a usá-la na roleta. A validação fica em `validateWheelList`. */
export function createWheelList(db: Database, sessionId: number, input: WheelListInput): number {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const id = tx
      .insert(wheelLists)
      .values({ sessionId, ...normalizeWheelList(input) })
      .returning({ id: wheelLists.id })
      .get().id;
    saveWheelState(tx, sessionId, { source: listSource(id), removed: [] });
    return id;
  });
}

/** Edita a lista; as opções que já saíram voltam para a roleta. */
export function updateWheelList(
  db: Database,
  sessionId: number,
  listId: number,
  input: WheelListInput,
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    tx.update(wheelLists)
      .set(normalizeWheelList(input))
      .where(and(eq(wheelLists.sessionId, sessionId), eq(wheelLists.id, listId)))
      .run();
    if (getWheelState(tx, sessionId).source === listSource(listId))
      saveWheelState(tx, sessionId, { removed: [] });
  });
}

/** Exclui a lista. Se era a da roleta, a roleta volta para os jogadores. */
export function deleteWheelList(db: Database, sessionId: number, listId: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    tx.delete(wheelLists)
      .where(and(eq(wheelLists.sessionId, sessionId), eq(wheelLists.id, listId)))
      .run();
    if (getWheelState(tx, sessionId).source === listSource(listId)) {
      saveWheelState(tx, sessionId, { source: 'players', removed: [] });
    }
  });
}

export type WheelState = { source: WheelSource; withoutReplacement: boolean; removed: string[] };

export function getWheelState(db: Database, sessionId: number): WheelState {
  const row = db
    .select({
      source: wheelStates.source,
      withoutReplacement: wheelStates.withoutReplacement,
      removed: wheelStates.removed,
    })
    .from(wheelStates)
    .where(eq(wheelStates.sessionId, sessionId))
    .get();
  return row ?? { source: 'players', withoutReplacement: false, removed: [] };
}

/** Grava as partes informadas do estado da roleta, mantendo as outras. */
export function saveWheelState(
  db: Database,
  sessionId: number,
  changes: Partial<WheelState>,
): void {
  if (!isSessionOpen(db, sessionId)) return;
  const next = { ...getWheelState(db, sessionId), ...changes };
  db.insert(wheelStates)
    .values({ sessionId, ...next })
    .onConflictDoUpdate({ target: wheelStates.sessionId, set: next })
    .run();
}
