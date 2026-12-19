/**
 * @jest-environment node
 */
import { sql } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseBulkText, wordKey } from '../../domain/dictionary';
import { currentQsePlayer, QSE_DEFAULT_CATEGORY, qsePlacement } from '../../domain/quem-sou-eu';
import { seededRandom } from '../../domain/random';
import {
  endQse,
  guessedQse,
  nextQseReveal,
  passQse,
  qseCategoryWords,
  qseGameQuery,
  startQse,
  undoQse,
  writeQseCharacter,
} from '../qse-repository';
import { addDictionaryWords } from '../dictionary-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia', 'Caio']);
});

const players = () => sessionPlayersQuery(db, sessionId).all();
const state = () => qseGameQuery(db, sessionId).get()!.state;

describe('Quem sou eu? no banco (QSE)', () => {
  it('a lista inicial traz a categoria Personagens (QSE-01.3)', () => {
    expect(qseCategoryWords(db, QSE_DEFAULT_CATEGORY).length).toBeGreaterThanOrEqual(30);
  });

  it('não repete personagens do dicionário na sessão enquanto houver novos (QSE-01.3)', () => {
    addDictionaryWords(db, parseBulkText('A\nB\nC\nD\nE\nF', 'Teste'));
    const options = {
      players: players(),
      source: 'dicionario' as const,
      category: 'Teste',
      turnSeconds: null,
    };
    expect(startQse(db, sessionId, options, seededRandom(1))).toBe('ok');
    const primeiro = Object.values(state().characters);
    endQse(db, sessionId);
    expect(startQse(db, sessionId, options, seededRandom(1))).toBe('ok');
    const segundo = Object.values(state().characters);
    expect(new Set([...primeiro, ...segundo]).size).toBe(6);
  });

  it('sorteia personagens do dicionário e joga até o fim (QSE-01 a QSE-05)', () => {
    const start = startQse(
      db,
      sessionId,
      { players: players(), source: 'dicionario', category: QSE_DEFAULT_CATEGORY, turnSeconds: 60 },
      seededRandom(3),
    );
    expect(start).toBe('ok');
    const s = state();
    expect(s.phase).toBe('distribuir');
    expect(new Set(Object.values(s.characters)).size).toBe(3);

    for (let i = 0; i < 3; i++) nextQseReveal(db, sessionId);
    expect(currentQsePlayer(state())?.name).toBe('Ana');
    passQse(db, sessionId);
    expect(currentQsePlayer(state())?.name).toBe('Bia');
    guessedQse(db, sessionId);
    guessedQse(db, sessionId);
    expect(state().phase).toBe('fim');
    expect(qsePlacement(state()).map((r) => [r.player.name, r.lost])).toEqual([
      ['Bia', false],
      ['Caio', false],
      ['Ana', true],
    ]);
  });

  it('desfaz a última jogada, um nível só (QSE-06.2)', () => {
    startQse(db, sessionId, {
      players: players(),
      source: 'jogadores',
      category: QSE_DEFAULT_CATEGORY,
      turnSeconds: null,
    });
    writeQseCharacter(db, sessionId, 'Shrek');
    writeQseCharacter(db, sessionId, 'Saci');
    undoQse(db, sessionId);
    expect(state().step).toBe(1);
    expect(state().characters).toEqual({ [players()[1].id]: 'Shrek' });
    undoQse(db, sessionId);
    expect(state().step).toBe(1);
  });

  it('não começa se a categoria tem menos personagens que jogadores', () => {
    expect(
      startQse(db, sessionId, {
        players: players(),
        source: 'dicionario',
        category: 'Não existe',
        turnSeconds: null,
      }),
    ).toBe('poucosPersonagens');
    expect(qseGameQuery(db, sessionId).get()).toBeUndefined();
  });

  it('encerrar tira o jogo da sessão (QSE-06.3)', () => {
    startQse(db, sessionId, {
      players: players(),
      source: 'jogadores',
      category: QSE_DEFAULT_CATEGORY,
      turnSeconds: null,
    });
    endQse(db, sessionId);
    expect(qseGameQuery(db, sessionId).get()).toBeUndefined();
  });
});

it('não consome palavras extras ao repetir início de jogo ativo', () => {
  addDictionaryWords(db, parseBulkText('A\nB\nC\nD\nE\nF', 'Teste'));
  const options = {
    players: players(),
    source: 'dicionario' as const,
    category: 'Teste',
    turnSeconds: null,
  };
  startQse(db, sessionId, options, seededRandom(1));
  const first = Object.values(state().characters);
  startQse(db, sessionId, options, seededRandom(1));
  expect(Object.values(state().characters)).toEqual(first);
  const used = db.get<{ total: number }>(sql`select count(*) as total from dictionary_draws`);
  expect(used).toEqual({ total: 3 });
});

it('preserva a palavra e a grafia da categoria quando a migração encontra um personagem existente', () => {
  db.run(sql`delete from dictionary_words where category = ${QSE_DEFAULT_CATEGORY}`);
  addDictionaryWords(db, parseBulkText('PAPÁI NOEL ; Minha dica', 'personagens'));
  const migration = readFileSync(resolve(__dirname, '../../../drizzle/0027_qse_games.sql'), 'utf8');
  const [, seed] = migration.split('--> statement-breakpoint');
  db.run(sql.raw(seed));

  const entries = db.all<{ text: string; category: string; hint: string }>(
    sql`select text, category, hint from dictionary_words where lower(category) = 'personagens'`,
  );
  expect(entries).toHaveLength(32);
  expect(entries.every((entry) => entry.category === 'personagens')).toBe(true);
  expect(entries.filter((entry) => wordKey(entry.text) === 'papai noel')).toEqual([
    { text: 'PAPÁI NOEL', category: 'personagens', hint: 'Minha dica' },
  ]);
});
