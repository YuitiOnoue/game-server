import { groupWordsPerPlayer, prepareGroupWords, prepareForbiddenWords } from './group-words';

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

it('exige uma proibida válida por palavra e recusa repetidas (PRO-01.7)', () => {
  const word = (text: string, forbidden: string) => ({ text, forbidden });
  expect(prepareForbiddenWords(['Lua'], [word(' Sol ', 'quente, sol, dia , Quente')], 1)).toEqual({
    ok: true,
    words: [{ text: 'Sol', forbidden: ['quente', 'dia'] }],
  });
  expect(prepareForbiddenWords(['Sol'], [word('sol', 'dia')], 1)).toEqual({
    ok: false,
    error: 'repeated',
  });
  expect(prepareForbiddenWords([], [word('Sol', 'sol, ,')], 1)).toEqual({
    ok: false,
    error: 'forbidden',
  });
});
