import { pickBankWord, type WordBankScope } from './word-bank';

type Game = 'impostor' | 'mimica';

const entries = [
  { game: 'impostor', sessionId: 1, text: 'Mar' },
  { game: 'impostor', sessionId: 1, text: 'Praia' },
  { game: 'mimica', sessionId: 1, text: 'Remar' },
  { game: 'impostor', sessionId: 2, text: 'Deserto' },
];

function available({ game, sessionId }: WordBankScope<Game>) {
  return entries.filter((entry) => entry.game === game && entry.sessionId === sessionId);
}

it('sorteia somente entre as palavras disponíveis no banco do jogo e da sessão', () => {
  expect(pickBankWord({ game: 'impostor', sessionId: 1 }, available, () => 0.75)?.text).toBe(
    'Praia',
  );
  expect(pickBankWord({ game: 'mimica', sessionId: 1 }, available, () => 0)?.text).toBe('Remar');
  expect(pickBankWord({ game: 'impostor', sessionId: 2 }, available, () => 0)?.text).toBe(
    'Deserto',
  );
});

it('banco vazio não sorteia nem usa o gerador aleatório', () => {
  const random = jest.fn(() => 0);
  expect(pickBankWord({ game: 'mimica', sessionId: 2 }, available, random)).toBeNull();
  expect(random).not.toHaveBeenCalled();
});
