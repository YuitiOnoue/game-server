import { drawGroupWord, groupWordCount, replaceGroupWords } from '../group-words-repository';
import { createSession } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import { addBankWord, remainingBankWordsQuery } from '../word-bank-repository';

it('sorteia sem repetir, separa sessões e jogos e renova apenas um banco esgotado', () => {
  const db = createTestDatabase();
  const session = createSession(db, 'Mesa', ['Ana']);
  const other = createSession(db, 'Outra', ['Bia']);
  addBankWord(
    db,
    { game: 'impostor', sessionId: session },
    {
      text: 'praia',
      hint: 'verão',
      authorId: null,
    },
  );
  expect(replaceGroupWords(db, session, ['Avião', 'Navio'])).toBe(true);
  expect(replaceGroupWords(db, session, ['Bicicleta'])).toBe(false);
  expect(replaceGroupWords(db, other, ['Carro'])).toBe(true);
  expect(drawGroupWord(db, session, () => 0)).toBe('Avião');
  expect(drawGroupWord(db, session, () => 0)).toBe('Navio');
  expect(drawGroupWord(db, session, () => 0)).toBeNull();
  expect(groupWordCount(db, session)).toEqual({ total: 2, remaining: 0 });
  expect(groupWordCount(db, other)).toEqual({ total: 1, remaining: 1 });
  expect(remainingBankWordsQuery(db, { game: 'impostor', sessionId: session }).get()?.count).toBe(
    1,
  );

  expect(replaceGroupWords(db, session, ['Árvore', 'arvore'])).toBe(false);
  expect(replaceGroupWords(db, session, ['Trem'])).toBe(true);
  expect(drawGroupWord(db, session, () => 0)).toBe('Trem');
});
