import { and, asc, eq } from 'drizzle-orm';

import {
  adjustAll,
  adjustEntry,
  createEntries,
  resetEntries,
  setEntry,
  type CounterEntry,
  type CounterScope,
  type CounterType,
} from '../domain/counters';
import { normalizeName } from '../domain/session';
import { counterTypes } from './schema';
import { assertSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

const columns = {
  id: counterTypes.id,
  name: counterTypes.name,
  scope: counterTypes.scope,
  initialValue: counterTypes.initialValue,
  entries: counterTypes.entries,
};

/** Tipos de contador da sessão, na ordem de criação (RF-12.2). */
export function counterTypesQuery(db: Database, sessionId: number) {
  return db
    .select(columns)
    .from(counterTypes)
    .where(eq(counterTypes.sessionId, sessionId))
    .orderBy(asc(counterTypes.createdAt), asc(counterTypes.id));
}

export function counterTypeByIdQuery(db: Database, sessionId: number, typeId: number) {
  return db
    .select(columns)
    .from(counterTypes)
    .where(and(eq(counterTypes.sessionId, sessionId), eq(counterTypes.id, typeId)));
}

type NewCounterType = {
  name: string;
  scope: CounterScope;
  initialValue: number;
  players: readonly { id: number; name: string }[];
  teams: readonly (readonly { name: string; playerId?: number }[])[];
};

/**
 * Cria o tipo com um contador para cada jogador ou time de agora (RF-12.3, RF-12.7).
 * A validação fica em `validateNewCounterType`.
 */
export function createCounterType(db: Database, sessionId: number, input: NewCounterType): number {
  assertSessionOpen(db, sessionId);
  const entries = createEntries(input.scope, input.initialValue, input.players, input.teams);
  return db
    .insert(counterTypes)
    .values({
      sessionId,
      name: normalizeName(input.name),
      scope: input.scope,
      initialValue: input.initialValue,
      entries,
    })
    .returning({ id: counterTypes.id })
    .get().id;
}

/** RF-12.9: editar o nome do tipo. */
export function renameCounterType(
  db: Database,
  sessionId: number,
  typeId: number,
  name: string,
): void {
  assertSessionOpen(db, sessionId);
  db.update(counterTypes)
    .set({ name: normalizeName(name) })
    .where(and(eq(counterTypes.sessionId, sessionId), eq(counterTypes.id, typeId)))
    .run();
}

/** RF-12.9: excluir o tipo e os contadores dele. */
export function deleteCounterType(db: Database, sessionId: number, typeId: number): void {
  assertSessionOpen(db, sessionId);
  db.delete(counterTypes)
    .where(and(eq(counterTypes.sessionId, sessionId), eq(counterTypes.id, typeId)))
    .run();
}

/** Lê o tipo, aplica a mudança nos contadores e grava (RF-12.8: fica salvo na sessão). */
function updateEntries(
  db: Database,
  sessionId: number,
  typeId: number,
  change: (type: CounterType) => CounterEntry[],
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const type = counterTypeByIdQuery(tx, sessionId, typeId).get();
    if (!type) return;
    tx.update(counterTypes)
      .set({ entries: change(type) })
      .where(eq(counterTypes.id, typeId))
      .run();
  });
}

/** RF-12.3: + ou − em um contador. */
export function adjustCounter(
  db: Database,
  sessionId: number,
  typeId: number,
  entryId: string,
  delta: number,
): void {
  updateEntries(db, sessionId, typeId, (t) => adjustEntry(t.entries, entryId, delta));
}

/** RF-12.11: grava o valor digitado num contador. */
export function setCounter(
  db: Database,
  sessionId: number,
  typeId: number,
  entryId: string,
  value: number,
): void {
  updateEntries(db, sessionId, typeId, (t) => setEntry(t.entries, entryId, value));
}

/** RF-12.4: + ou − em todos os contadores do tipo. */
export function adjustCounterType(
  db: Database,
  sessionId: number,
  typeId: number,
  delta: number,
): void {
  updateEntries(db, sessionId, typeId, (t) => adjustAll(t.entries, delta));
}

/** RF-12.5: zera um tipo (volta ao valor inicial). */
export function resetCounterType(db: Database, sessionId: number, typeId: number): void {
  updateEntries(db, sessionId, typeId, (t) => resetEntries(t.entries, t.initialValue));
}

/** RF-12.5: zerar global, todos os tipos da sessão. */
export function resetAllCounters(db: Database, sessionId: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    for (const type of counterTypesQuery(tx, sessionId).all()) {
      tx.update(counterTypes)
        .set({ entries: resetEntries(type.entries, type.initialValue) })
        .where(eq(counterTypes.id, type.id))
        .run();
    }
  });
}
