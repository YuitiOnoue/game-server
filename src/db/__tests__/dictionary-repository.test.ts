/**
 * @jest-environment node
 */
import { sql } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { parseBulkText, wordKey } from '../../domain/dictionary';
import { DICTIONARY_SEED } from '../../domain/dictionary-seed';
import {
  addDictionaryWords,
  deleteDictionaryCategory,
  deleteDictionaryWord,
  dictionaryWordCount,
  dictionaryWordsQuery,
  drawDictionaryWord,
  restoreDictionarySeed,
  updateDictionaryWord,
} from '../dictionary-repository';
import { dictionaryDraws, dictionaryWords } from '../schema';
import { createSession } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;

const strip = (
  rows: { text: string; category: string; hint: string | null; forbidden: string[] }[],
) => rows.map(({ text, category, hint, forbidden }) => ({ text, category, hint, forbidden }));

beforeEach(() => {
  db = createTestDatabase();
});

describe('dicionário (RF-08)', () => {
  it('a migração traz a lista inicial (RF-08.4)', () => {
    const rows = strip(dictionaryWordsQuery(db).all());
    const sort = (list: typeof rows) =>
      [...list].sort((a, b) => `${a.category}|${a.text}`.localeCompare(`${b.category}|${b.text}`));
    expect(sort(rows)).toEqual(sort(DICTIONARY_SEED));
  });

  it('amplia a lista sem recriar categorias apagadas ou substituir edições (RF-08.4)', () => {
    deleteDictionaryCategory(db, 'Comidas');
    db.run(sql`DELETE FROM dictionary_words WHERE text IN ('Tigre', 'Gato')`);
    db.run(
      sql`UPDATE dictionary_words SET hint = 'Minha dica', forbidden = '["latir","osso","coleira"]' WHERE text = 'Cachorro'`,
    );
    db.run(
      sql`UPDATE dictionary_words SET text = 'zébra', forbidden = '["savana"]' WHERE text = 'Zebra'`,
    );

    const file = resolve(__dirname, '../../../drizzle/0042_dicionario.sql');
    for (const statement of readFileSync(file, 'utf8').split('--> statement-breakpoint')) {
      db.run(sql.raw(statement));
    }

    const rows = dictionaryWordsQuery(db).all();
    expect(rows.filter((w) => w.category === 'Comidas' || w.text === 'Gato')).toEqual([]);
    expect(rows.find((w) => w.text === 'Tigre')).toBeDefined();
    expect(rows.find((w) => w.text === 'Cachorro')?.hint).toBe('Minha dica');
    expect(rows.filter((w) => wordKey(w.text) === 'zebra')).toMatchObject([
      { text: 'zébra', forbidden: ['savana'] },
    ]);
  });

  it('preserva a entrada de Cavalo editada ao corrigir a lista inicial (RF-08.4)', () => {
    db.update(dictionaryWords)
      .set({ forbidden: ['cela', 'galope', 'crina'] })
      .where(sql`${dictionaryWords.text} = 'Cavalo'`)
      .run();

    const file = resolve(__dirname, '../../../drizzle/0040_corrigir-sela.sql');
    db.run(sql.raw(readFileSync(file, 'utf8')));

    const horse = dictionaryWordsQuery(db)
      .all()
      .find((word) => word.text === 'Cavalo');
    expect(horse?.forbidden).toEqual(['cela', 'galope', 'crina']);
  });

  it('a migração das proibidas não mexe no que o usuário escreveu (RF-08.4)', () => {
    const edit = (text: string, set: { forbidden: string[]; hint?: string }) =>
      db
        .update(dictionaryWords)
        .set(set)
        .where(sql`${dictionaryWords.text} = ${text}`)
        .run();
    edit('Padaria', { forbidden: ['sonho'] });
    edit('Batman', { forbidden: [], hint: 'Caverna' });
    addDictionaryWords(db, parseBulkText('Batman', 'Heróis'));

    const file = resolve(__dirname, '../../../drizzle/0034_forbidden_words.sql');
    db.run(sql.raw(readFileSync(file, 'utf8')));

    const words = strip(dictionaryWordsQuery(db).all());
    expect(words.find((w) => w.text === 'Padaria')?.forbidden).toEqual(['sonho']);
    expect(words.filter((w) => w.text === 'Batman')).toEqual([
      { text: 'Batman', category: 'Heróis', hint: null, forbidden: [] },
      {
        text: 'Batman',
        category: 'Personagens',
        hint: 'Caverna',
        forbidden: ['Robin', 'Coringa', 'Gotham'],
      },
    ]);
  });

  it('a migração das ações respeita o que o usuário mudou ou apagou (RF-08.4)', () => {
    const file = resolve(__dirname, '../../../drizzle/0039_mimica_words.sql');
    const migrate = () => db.run(sql.raw(readFileSync(file, 'utf8')));
    const actions = () =>
      strip(dictionaryWordsQuery(db).all()).filter((w) => w.category === 'Ações para mímica');
    const before = actions().length;
    db.update(dictionaryWords)
      .set({ text: 'bocejar', hint: 'Aula' })
      .where(sql`${dictionaryWords.text} = 'Bocejar'`)
      .run();
    migrate();
    expect(actions()).toHaveLength(before);
    expect(actions().find((w) => w.text === 'bocejar')?.hint).toBe('Aula');

    db.delete(dictionaryWords)
      .where(sql`${dictionaryWords.category} = 'Ações para mímica'`)
      .run();
    migrate();
    expect(actions()).toEqual([]);
  });

  it('adiciona várias, ignora repetidas e restaura a lista inicial', () => {
    expect(
      addDictionaryWords(db, parseBulkText('Gato\nlhama ; Altitude\nLhama', 'animais')),
    ).toEqual({ added: 1, duplicates: 2 });
    const lhama = dictionaryWordsQuery(db)
      .all()
      .find((w) => w.text === 'lhama');
    expect(lhama).toMatchObject({ category: 'Animais', hint: 'Altitude' });

    deleteDictionaryCategory(db, 'Comidas');
    const gato = dictionaryWordsQuery(db)
      .all()
      .find((w) => w.text === 'Gato')!;
    deleteDictionaryWord(db, gato.id);
    expect(restoreDictionarySeed(db)).toBe(101);
    expect(restoreDictionarySeed(db)).toBe(0);
    // A palavra do usuário continua.
    expect(
      dictionaryWordsQuery(db)
        .all()
        .some((w) => w.text === 'lhama'),
    ).toBe(true);
  });

  it('importa 9.000 palavras, respeita a grafia e conta as repetições entre lotes', () => {
    addDictionaryWords(db, parseBulkText('Original', 'Coleção'));
    const text = Array.from({ length: 9000 }, (_, i) => `Nome ${i}`).join('\n');
    const entries = parseBulkText(text + '\nNome 0\nOriginal', 'colecao');
    expect(addDictionaryWords(db, entries)).toEqual({ added: 9000, duplicates: 2 });
    expect(
      dictionaryWordsQuery(db)
        .all()
        .filter((row) => row.category === 'Coleção'),
    ).toHaveLength(9001);
  });

  it('reverte os lotes anteriores quando o último falha', () => {
    db.run(sql`CREATE TRIGGER reject_test_word BEFORE INSERT ON dictionary_words
      WHEN NEW.text = 'Falha do teste' BEGIN SELECT RAISE(ABORT, 'lote recusado'); END`);
    const before = dictionaryWordsQuery(db).all();
    const text = Array.from({ length: 401 }, (_, i) => `Válida ${i}`).join('\n');
    expect(() =>
      addDictionaryWords(db, parseBulkText(text + '\nFalha do teste', 'Coleção')),
    ).toThrow();
    expect(dictionaryWordsQuery(db).all()).toEqual(before);
  });

  it('reinicia uma categoria grande só para a sessão e o filtro escolhidos', () => {
    // Mais palavras que o limite de 32.766 parâmetros do SQLite de teste.
    const wordCount = 33_000;
    const text = Array.from({ length: wordCount }, (_, i) => `Nome ${i} ; dica`).join('\n');
    addDictionaryWords(db, parseBulkText(text + '\nSem dica', 'Coleção'));
    const one = createSession(db, 'Um', ['Ana']);
    const two = createSession(db, 'Dois', ['Bia']);
    for (const id of [one, two]) {
      // Consome todas as palavras sem precisar executar milhares de sorteios neste caso.
      db.run(sql`INSERT INTO ${dictionaryDraws} (session_id, word_id)
        SELECT ${id}, id FROM ${dictionaryWords}`);
    }
    const filter = { category: 'Coleção', requireHint: true };
    expect(drawDictionaryWord(db, one, filter, () => 0)?.restarted).toBe(true);
    expect(dictionaryWordCount(db, one, filter)).toEqual({
      total: wordCount,
      remaining: wordCount - 1,
    });
    expect(dictionaryWordCount(db, one, { category: null }).remaining).toBe(wordCount - 1);
    expect(dictionaryWordCount(db, two, filter).remaining).toBe(0);
  });

  it('edita uma palavra sem deixar repetir na categoria', () => {
    const gato = dictionaryWordsQuery(db)
      .all()
      .find((w) => w.text === 'Gato')!;
    expect(
      updateDictionaryWord(db, gato.id, {
        text: 'cachorro',
        category: 'Animais',
        hint: '',
        forbidden: [],
      }),
    ).toBe('duplicate');
    expect(
      updateDictionaryWord(db, gato.id, {
        text: ' ',
        category: 'Animais',
        hint: '',
        forbidden: [],
      }),
    ).toBe('emptyWord');
    expect(
      updateDictionaryWord(db, gato.id, {
        text: 'Gato persa',
        category: 'Bichos',
        hint: '',
        forbidden: ['pelo'],
      }),
    ).toBeNull();
    expect(
      dictionaryWordsQuery(db)
        .all()
        .find((w) => w.id === gato.id),
    ).toMatchObject({
      text: 'Gato persa',
      category: 'Bichos',
      hint: null,
      forbidden: ['pelo'],
    });
  });

  it('sorteia sem repetir na sessão e recomeça quando a categoria acaba (RF-08.3)', () => {
    deleteDictionaryCategory(db, 'Animais');
    addDictionaryWords(db, parseBulkText('Gato ; Bigode\nCão\nRato ; Queijo', 'Animais'));
    const sessionId = createSession(db, 'Noite', ['Ana', 'Bruno', 'Carla']);
    const other = createSession(db, 'Outra', ['Ana', 'Bruno', 'Carla']);
    const filter = { category: 'Animais', requireHint: true };
    expect(dictionaryWordCount(db, sessionId, filter)).toEqual({ total: 2, remaining: 2 });

    const first = drawDictionaryWord(db, sessionId, filter)!;
    const second = drawDictionaryWord(db, sessionId, filter)!;
    expect(first.restarted || second.restarted).toBe(false);
    expect(new Set([first.word.text, second.word.text])).toEqual(new Set(['Gato', 'Rato']));
    expect(dictionaryWordCount(db, sessionId, filter).remaining).toBe(0);
    // Outra sessão não é afetada.
    expect(dictionaryWordCount(db, other, filter).remaining).toBe(2);

    const third = drawDictionaryWord(db, sessionId, filter)!;
    expect(third.restarted).toBe(true);
    expect(dictionaryWordCount(db, sessionId, filter).remaining).toBe(1);

    expect(drawDictionaryWord(db, sessionId, { category: 'Nada' })).toBeNull();
    // Todas as categorias.
    expect(dictionaryWordCount(db, sessionId, { category: null }).total).toBe(
      dictionaryWordsQuery(db).all().length,
    );
  });
});
