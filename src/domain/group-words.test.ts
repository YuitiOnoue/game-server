import { groupWordsPerPlayer, prepareGroupWords } from './group-words';

it('aceita a quantidade completa e rejeita palavras repetidas, inclusive de outro jogador', () => {
  expect(prepareGroupWords(['avião'], ['  ônibus  ', 'navio'], 2)).toEqual(['ônibus', 'navio']);
  expect(prepareGroupWords(['avião'], ['AVIAO', 'navio'], 2)).toBeNull();
  expect(prepareGroupWords([], ['  São Paulo  ', 'sao  paulo'], 2)).toBeNull();
  expect(prepareGroupWords([], ['navio'], 2)).toBeNull();
  expect(prepareGroupWords([], ['   '], 1)).toBeNull();
});

it('aceita de uma a dez palavras por jogador e preserva os presets antigos', () => {
  expect(groupWordsPerPlayer(1)).toBe(1);
  expect(groupWordsPerPlayer(10)).toBe(10);
  for (const invalid of [undefined, 0, 11, 2.5, '3']) {
    expect(groupWordsPerPlayer(invalid)).toBeUndefined();
  }
});
