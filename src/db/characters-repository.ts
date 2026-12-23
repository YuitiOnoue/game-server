import { asc, eq } from 'drizzle-orm';

import type { CharacterEntry, RepeatRule } from '../domain/characters';
import { normalizeName } from '../domain/session';
import {
  characterDraws,
  characterDrawSettings,
  characterLists,
  type CharacterDrawResult,
} from './schema';
import { assertSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

/** Listas de personagens, na ordem de criação (RF-16.1). */
export function characterListsQuery(db: Database) {
  return db
    .select({ id: characterLists.id, name: characterLists.name, entries: characterLists.entries })
    .from(characterLists)
    .orderBy(asc(characterLists.createdAt), asc(characterLists.id));
}

type ListInput = { name: string; entries: CharacterEntry[] };

/** Cria a lista. A validação fica em `validateCharacterList`. */
export function createCharacterList(db: Database, input: ListInput): number {
  return db
    .insert(characterLists)
    .values({ name: normalizeName(input.name), entries: input.entries })
    .returning({ id: characterLists.id })
    .get().id;
}

export function updateCharacterList(db: Database, id: number, input: ListInput): void {
  db.update(characterLists)
    .set({ name: normalizeName(input.name), entries: input.entries })
    .where(eq(characterLists.id, id))
    .run();
}

/** Exclui a lista. Os sorteios já feitos guardam o nome dela e continuam aparecendo. */
export function deleteCharacterList(db: Database, id: number): void {
  db.delete(characterLists).where(eq(characterLists.id, id)).run();
}

export type CharacterDrawSettings = {
  listId: number | null;
  repeatRule: RepeatRule;
  excluded: number[];
};

export const DEFAULT_CHARACTER_SETTINGS: CharacterDrawSettings = {
  listId: null,
  repeatRule: 'team',
  excluded: [],
};

/** Configuração salva da tela Sortear personagens na sessão (RF-16.5). */
export function getCharacterDrawSettings(db: Database, sessionId: number): CharacterDrawSettings {
  const row = db
    .select()
    .from(characterDrawSettings)
    .where(eq(characterDrawSettings.sessionId, sessionId))
    .get();
  if (!row) return DEFAULT_CHARACTER_SETTINGS;
  return { listId: row.listId, repeatRule: row.repeatRule, excluded: row.excluded };
}

export function saveCharacterDrawSettings(
  db: Database,
  sessionId: number,
  settings: CharacterDrawSettings,
): void {
  assertSessionOpen(db, sessionId);
  db.insert(characterDrawSettings)
    .values({ sessionId, ...settings })
    .onConflictDoUpdate({ target: characterDrawSettings.sessionId, set: settings })
    .run();
}

/** Último sorteio de personagens da sessão (RF-16.6), ou nenhum. */
export function lastCharacterDrawQuery(db: Database, sessionId: number) {
  return db.select().from(characterDraws).where(eq(characterDraws.sessionId, sessionId));
}

/** Grava o sorteio como o último da sessão, substituindo o anterior. */
export function saveCharacterDraw(
  db: Database,
  sessionId: number,
  listName: string,
  results: CharacterDrawResult[],
): void {
  assertSessionOpen(db, sessionId);
  const values = { listName, results, createdAt: new Date() };
  db.insert(characterDraws)
    .values({ sessionId, ...values })
    .onConflictDoUpdate({ target: characterDraws.sessionId, set: values })
    .run();
}
