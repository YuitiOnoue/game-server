/**
 * @jest-environment node
 */
import { sql } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { availableDice, customDieKey, rollDice } from '../../domain/dice';
import { seededRandom } from '../../domain/random';
import {
  createCustomDie,
  customDiceQuery,
  customDieByIdQuery,
  deleteCustomDie,
  getDiceSelection,
  getNumberRange,
  saveNumberRange,
  rollByIdQuery,
  rollHistoryQuery,
  saveDiceSelection,
  saveRoll,
  updateCustomDie,
} from '../dice-repository';
import { customDice, diceRolls } from '../schema';
import { archiveSession, createSession, deleteArchivedSession } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'RPG', ['Ana']);
});

describe('dados personalizados (RF-06.8, RF-06.12)', () => {
  it('cria, edita e lista na ordem de criação, só na própria sessão', () => {
    const other = createSession(db, 'Outra', ['Bia']);
    const a = createCustomDie(db, sessionId, { name: '  Cores ', faces: [' Azul', 'Verde '] });
    createCustomDie(db, sessionId, { name: 'Bônus', faces: ['+2', 'Nada'] });
    createCustomDie(db, other, { name: 'Alheio', faces: ['x', 'y'] });

    expect(customDiceQuery(db, sessionId).all()).toEqual([
      { id: a, name: 'Cores', faces: ['Azul', 'Verde'] },
      expect.objectContaining({ name: 'Bônus' }),
    ]);

    updateCustomDie(db, sessionId, a, { name: 'Cor', faces: ['A', 'B', 'C'] });
    expect(customDieByIdQuery(db, sessionId, a).get()).toEqual({
      id: a,
      name: 'Cor',
      faces: ['A', 'B', 'C'],
    });
    // Não edita dado de outra sessão.
    expect(customDieByIdQuery(db, other, a).get()).toBeUndefined();
  });

  it('excluir tira o dado da seleção, mas mantém o histórico', () => {
    const dieId = createCustomDie(db, sessionId, { name: 'Cores', faces: ['Azul', 'Verde'] });
    saveDiceSelection(db, sessionId, { d6: 2, [`custom:${dieId}`]: 1 });
    const dice = availableDice(customDiceQuery(db, sessionId).all());
    const rollId = saveRoll(db, sessionId, rollDice(getDiceSelection(db, sessionId), dice));

    deleteCustomDie(db, sessionId, dieId);

    expect(customDiceQuery(db, sessionId).all()).toEqual([]);
    expect(getDiceSelection(db, sessionId)).toEqual({ d6: 2 });
    expect(
      rollByIdQuery(db, sessionId, rollId)
        .get()
        ?.groups.map((g) => g.label),
    ).toEqual(['d6', 'Cores']);
  });
});

describe('seleção (RF-06.9)', () => {
  it('começa vazia e guarda as quantidades por sessão', () => {
    expect(getDiceSelection(db, sessionId)).toEqual({});
    saveDiceSelection(db, sessionId, { d20: 1, coin: 1 });
    saveDiceSelection(db, sessionId, { d20: 2 });
    expect(getDiceSelection(db, sessionId)).toEqual({ d20: 2 });
  });
});

describe('histórico de jogadas (RF-06.11)', () => {
  it('guarda valores e soma e lista da mais recente para a mais antiga', () => {
    const dice = availableDice([]);
    const first = rollDice({ d6: 2 }, dice, seededRandom(1));
    const second = rollDice({ coin: 1 }, dice, seededRandom(2));
    const firstId = saveRoll(db, sessionId, first);
    const secondId = saveRoll(db, sessionId, second);

    const history = rollHistoryQuery(db, sessionId, 'dice').all();
    expect(history.map((r) => r.id)).toEqual([secondId, firstId]);
    expect(history[1]).toEqual(
      expect.objectContaining({ groups: first.groups, total: first.total }),
    );
    expect(history[0].total).toBeNull();
  });

  it('separa o histórico de dados do da roleta, sem depender do rótulo', () => {
    const custom = createCustomDie(db, sessionId, { name: 'Roleta (Bônus)', faces: ['A', 'B'] });
    const dice = availableDice(customDiceQuery(db, sessionId).all());
    const dieId = saveRoll(db, sessionId, rollDice({ [customDieKey(custom)]: 1 }, dice));
    const wheel = { label: 'Roleta (Letras)', values: ['K'], summable: false };
    const wheelId = saveRoll(db, sessionId, { groups: [wheel], total: null }, 'wheel');

    expect(
      rollHistoryQuery(db, sessionId, 'dice')
        .all()
        .map((r) => r.id),
    ).toEqual([dieId]);
    expect(rollHistoryQuery(db, sessionId, 'wheel').all()).toEqual([
      expect.objectContaining({ id: wheelId, groups: [wheel], kind: 'wheel' }),
    ]);
  });

  it('a migração marca como roleta os giros gravados antes da coluna kind', () => {
    const wheel = { label: 'Roleta (Jogadores)', values: ['Ana'], summable: false };
    const wheelId = saveRoll(db, sessionId, { groups: [wheel], total: null });
    const coinId = saveRoll(db, sessionId, rollDice({ coin: 1 }, availableDice([])));
    const twoFaces = { label: 'Roleta (x)', values: ['1', '2'], summable: false };
    const twoFacesId = saveRoll(db, sessionId, { groups: [twoFaces], total: null });

    const migration = readFileSync(
      resolve(__dirname, '../../../drizzle/0025_dice_roll_kind.sql'),
      'utf8',
    );
    for (const statement of migration.split('--> statement-breakpoint').slice(1)) {
      db.run(sql.raw(statement));
    }

    expect(
      rollHistoryQuery(db, sessionId, 'wheel')
        .all()
        .map((r) => r.id),
    ).toEqual([wheelId]);
    expect(
      rollHistoryQuery(db, sessionId, 'dice')
        .all()
        .map((r) => r.id),
    ).toEqual([twoFacesId, coinId]);
  });

  it('some ao excluir a sessão arquivada', () => {
    createCustomDie(db, sessionId, { name: 'Cores', faces: ['Azul', 'Verde'] });
    saveRoll(db, sessionId, rollDice({ d4: 1 }, availableDice([])));
    archiveSession(db, sessionId);
    deleteArchivedSession(db, sessionId);
    expect(db.select().from(diceRolls).all()).toEqual([]);
    expect(db.select().from(customDice).all()).toEqual([]);
  });
});

describe('intervalo do dado Número (RF-06.13)', () => {
  it('começa em 1 a 100, fica salvo na sessão e não apaga a seleção', () => {
    expect(getNumberRange(db, sessionId)).toEqual({ min: 1, max: 100 });
    saveDiceSelection(db, sessionId, { number: 2 });
    saveNumberRange(db, sessionId, { min: -5, max: 5 });
    expect(getNumberRange(db, sessionId)).toEqual({ min: -5, max: 5 });
    expect(getDiceSelection(db, sessionId)).toEqual({ number: 2 });
    saveDiceSelection(db, sessionId, { number: 1 });
    expect(getNumberRange(db, sessionId)).toEqual({ min: -5, max: 5 });
  });
});
