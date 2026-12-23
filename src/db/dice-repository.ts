import { and, asc, desc, eq } from 'drizzle-orm';

import {
  customDieKey,
  DEFAULT_NUMBER_RANGE,
  type NumberRange,
  normalizeCustomDie,
  type DiceSelection,
  type RollKind,
  type RollResult,
} from '../domain/dice';
import { customDice, diceRolls, diceSelections } from './schema';
import { assertSessionOpen, isSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

/** Dados personalizados da sessão, na ordem de criação (RF-06.12). */
export function customDiceQuery(db: Database, sessionId: number) {
  return db
    .select({ id: customDice.id, name: customDice.name, faces: customDice.faces })
    .from(customDice)
    .where(eq(customDice.sessionId, sessionId))
    .orderBy(asc(customDice.createdAt), asc(customDice.id));
}

export function customDieByIdQuery(db: Database, sessionId: number, dieId: number) {
  return db
    .select({ id: customDice.id, name: customDice.name, faces: customDice.faces })
    .from(customDice)
    .where(and(eq(customDice.sessionId, sessionId), eq(customDice.id, dieId)));
}

type CustomDieInput = { name: string; faces: readonly string[] };

/** Cria um dado personalizado. A validação (nome único etc.) fica em `validateCustomDie`. */
export function createCustomDie(db: Database, sessionId: number, input: CustomDieInput): number {
  assertSessionOpen(db, sessionId);
  const { name, faces } = normalizeCustomDie(input);
  return db
    .insert(customDice)
    .values({ sessionId, name, faces })
    .returning({ id: customDice.id })
    .get().id;
}

export function updateCustomDie(
  db: Database,
  sessionId: number,
  dieId: number,
  input: CustomDieInput,
): void {
  assertSessionOpen(db, sessionId);
  const { name, faces } = normalizeCustomDie(input);
  db.update(customDice)
    .set({ name, faces })
    .where(and(eq(customDice.sessionId, sessionId), eq(customDice.id, dieId)))
    .run();
}

/** Exclui o dado e o tira da seleção atual. O histórico de jogadas não muda. */
export function deleteCustomDie(db: Database, sessionId: number, dieId: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    tx.delete(customDice)
      .where(and(eq(customDice.sessionId, sessionId), eq(customDice.id, dieId)))
      .run();
    const { [customDieKey(dieId)]: _removed, ...rest } = getDiceSelection(tx, sessionId);
    saveDiceSelection(tx, sessionId, rest);
  });
}

/** Quantidades escolhidas na tela de dados da sessão (RF-06.9). */
export function getDiceSelection(db: Database, sessionId: number): DiceSelection {
  const row = db
    .select({ counts: diceSelections.counts })
    .from(diceSelections)
    .where(eq(diceSelections.sessionId, sessionId))
    .get();
  return row?.counts ?? {};
}

export function saveDiceSelection(db: Database, sessionId: number, counts: DiceSelection): void {
  if (!isSessionOpen(db, sessionId)) return;
  db.insert(diceSelections)
    .values({ sessionId, counts })
    .onConflictDoUpdate({ target: diceSelections.sessionId, set: { counts } })
    .run();
}

/** Intervalo do dado "Número" da sessão (RF-06.13). */
export function getNumberRange(db: Database, sessionId: number): NumberRange {
  const row = db
    .select({ min: diceSelections.numberMin, max: diceSelections.numberMax })
    .from(diceSelections)
    .where(eq(diceSelections.sessionId, sessionId))
    .get();
  return row ?? DEFAULT_NUMBER_RANGE;
}

export function saveNumberRange(db: Database, sessionId: number, range: NumberRange): void {
  if (!isSessionOpen(db, sessionId)) return;
  const set = { numberMin: range.min, numberMax: range.max };
  db.insert(diceSelections)
    .values({ sessionId, ...set })
    .onConflictDoUpdate({ target: diceSelections.sessionId, set })
    .run();
}

/**
 * Grava uma jogada no histórico da sessão (RF-06.11): `dice` para a tela de dados e
 * `wheel` para a roleta. Retorna o id da jogada.
 */
export function saveRoll(
  db: Database,
  sessionId: number,
  result: RollResult,
  kind: RollKind = 'dice',
): number {
  assertSessionOpen(db, sessionId);
  return db
    .insert(diceRolls)
    .values({ sessionId, groups: result.groups, total: result.total, kind })
    .returning({ id: diceRolls.id })
    .get().id;
}

export function rollByIdQuery(db: Database, sessionId: number, rollId: number) {
  return db
    .select()
    .from(diceRolls)
    .where(and(eq(diceRolls.sessionId, sessionId), eq(diceRolls.id, rollId)));
}

/**
 * Histórico de um tipo de jogada da sessão (RF-06.11), da mais recente para a mais antiga:
 * o de dados não mostra a roleta e vice-versa.
 */
export function rollHistoryQuery(db: Database, sessionId: number, kind: RollKind) {
  return db
    .select()
    .from(diceRolls)
    .where(and(eq(diceRolls.sessionId, sessionId), eq(diceRolls.kind, kind)))
    .orderBy(desc(diceRolls.createdAt), desc(diceRolls.id));
}
