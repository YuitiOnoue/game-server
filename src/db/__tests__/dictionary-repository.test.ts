/**
 * @jest-environment node
 */
import { parseBulkText } from '../../domain/dictionary';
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

  it('adiciona várias, ignora repetidas e restaura a lista inicial', () => {
    expect(
      addDictionaryWords(db, parseBulkText('Gato\nzebra ; Listras\nZebra', 'animais')),
    ).toEqual({ added: 1, duplicates: 2 });
    const zebra = dictionaryWordsQuery(db)
      .all()
      .find((w) => w.text === 'zebra');
    expect(zebra).toMatchObject({ category: 'Animais', hint: 'Listras' });

    deleteDictionaryCategory(db, 'Comidas');
    const gato = dictionaryWordsQuery(db)
      .all()
      .find((w) => w.text === 'Gato')!;
    deleteDictionaryWord(db, gato.id);
    expect(restoreDictionarySeed(db)).toBe(31);
    expect(restoreDictionarySeed(db)).toBe(0);
    // A palavra do usuário continua.
    expect(
      dictionaryWordsQuery(db)
        .all()
        .some((w) => w.text === 'zebra'),
    ).toBe(true);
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
