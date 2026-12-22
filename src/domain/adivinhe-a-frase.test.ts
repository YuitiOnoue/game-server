import {
  createPhraseGame,
  PHRASE_REVEAL_MS,
  phrasePlayerOnTurn,
  playPhraseGame,
  type PhraseAction,
  type PhraseGame,
} from './adivinhe-a-frase';
import { phraseView, readPhraseMessage } from './online/adivinhe-a-frase';

const people = [
  { id: 1, name: 'Ana' },
  { id: 2, name: 'Bruno' },
  { id: 3, name: 'Carla' },
];
const game = () => createPhraseGame(people, 1)!;
const play = (state: PhraseGame, id: number, action: PhraseAction, now = 0) =>
  playPhraseGame(state, id, state.turn, action, now, () => 0.99);

function voteOnTurn(state: PhraseGame, first: string, second: string, now: number) {
  const [writer, other] = people.filter(({ id }) => id !== phrasePlayerOnTurn(state).id);
  state = play(state, writer.id, { kind: 'write', text: first });
  state = play(state, other.id, { kind: 'write', text: second });
  state = play(state, writer.id, { kind: 'vote', option: 1 });
  return play(state, other.id, { kind: 'vote', option: 0 }, now);
}

test('FRA-01.2 exige pelo menos três jogadores distintos e um host na partida', () => {
  expect(createPhraseGame(people.slice(0, 2), 1)).toBeNull();
  expect(createPhraseGame([...people, people[0]], 1)).toBeNull();
  expect(createPhraseGame(people, 4)).toBeNull();
  expect(phrasePlayerOnTurn(game()).name).toBe('Ana');
});

test('FRA-02: valida autor, resposta duplicada e voto na própria frase; desempata por sorteio', () => {
  const initial = game();
  expect(play(initial, 1, { kind: 'write', text: 'minha' })).toBe(initial);
  expect(play(initial, 2, { kind: 'write', text: '   ' })).toBe(initial);
  const writing = play(initial, 2, { kind: 'write', text: '  Bora  lá   ' });
  expect(play(writing, 2, { kind: 'write', text: 'repetida' })).toBe(writing);
  const voting = play(writing, 3, { kind: 'write', text: 'Tudo certo' });
  expect(play(voting, 2, { kind: 'vote', option: 0 })).toBe(voting);
  expect(play(voting, 1, { kind: 'vote', option: 1 })).toBe(voting);
  const voted = play(voting, 2, { kind: 'vote', option: 1 });
  expect(play(voted, 2, { kind: 'vote', option: 1 })).toBe(voted);
  const guessing = play(voted, 3, { kind: 'vote', option: 0 }, 1000);
  expect(guessing.phase).toMatchObject({
    kind: 'guessing',
    phrase: { text: 'Tudo certo' },
    votes: 1,
    startedAt: 1000,
  });
  expect(guessing.leftovers[1]).toEqual([{ authorId: 2, text: 'Bora lá' }]);
});

test('FRA-02 e FRA-03: frase fica fora da mensagem do jogador da vez até a revelação', () => {
  const guessing = voteOnTurn(game(), 'Opção A', 'Opção B', 1000);
  const ana = phraseView(12, guessing, 1, 3500);
  expect(ana?.phase).toEqual({ kind: 'guessing', phrase: null, elapsedMs: 2500 });
  expect(JSON.stringify(ana)).not.toMatch(/Opção [AB]/);
  expect(phraseView(12, guessing, 2, 3500)?.phase).toMatchObject({ phrase: 'Opção B' });
  expect(play(guessing, 1, { kind: 'answer', guessed: true })).toBe(guessing);
  expect(play(guessing, 4, { kind: 'answer', guessed: true })).toBe(guessing);
  const revealed = play(guessing, 3, { kind: 'answer', guessed: false }, 4000);
  expect(phraseView(12, revealed, 1, 5000)?.phase).toEqual({
    kind: 'reveal',
    phrase: 'Opção B',
    guessed: false,
    elapsedMs: 3000,
  });
  expect(play(revealed, 1, { kind: 'advance' }, 4001)).toBe(revealed);
  const next = play(revealed, 1, { kind: 'advance' }, 4000 + PHRASE_REVEAL_MS);
  expect(phrasePlayerOnTurn(next).id).toBe(2);
  expect(playPhraseGame(next, 3, 0, { kind: 'write', text: 'Outra vez' }, 0)).toBe(next);
});

test('FRA-04: reutiliza a sobra única e descarta todas as sobras ao escrever novas', () => {
  let state = game();
  for (const [index, player] of people.entries()) {
    expect(phrasePlayerOnTurn(state).id).toBe(player.id);
    state = voteOnTurn(state, `Sobra ${player.name}`, `Frase ${player.name}`, index);
    const other = people.find(({ id }) => id !== player.id)!;
    state = play(state, other.id, { kind: 'answer', guessed: true }, index);
    state = play(state, 1, { kind: 'advance' }, index + PHRASE_REVEAL_MS);
  }
  expect(state.phase.kind).toBe('round-end');
  expect(play(state, 2, { kind: 'next-round', reuse: true })).toBe(state);
  const reuse = play(state, 1, { kind: 'next-round', reuse: true });
  expect(reuse.phase).toMatchObject({ kind: 'guessing', phrase: { text: 'Sobra Ana' }, votes: 0 });
  const rewrite = play(state, 1, { kind: 'next-round', reuse: false });
  expect(rewrite.phase).toEqual({ kind: 'writing', phrases: [] });
  expect(rewrite.leftovers).toEqual({});
});

test('FRA-04: vota novamente quando sobram várias e pede escrita ao esgotar as sobras', () => {
  const state = game();
  const round = {
    ...state,
    turn: 2,
    phase: { kind: 'round-end' as const },
    leftovers: {
      1: [
        { authorId: 2, text: 'Bora' },
        { authorId: 3, text: 'Vamos' },
      ],
    },
  };
  const reuse = play(round, 1, { kind: 'next-round', reuse: true });
  expect(reuse.phase).toMatchObject({ kind: 'voting', phrases: round.leftovers[1] });
  const exhausted = play({ ...round, leftovers: {} }, 1, { kind: 'next-round', reuse: true });
  expect(exhausted.phase.kind).toBe('writing');
});

test('FRA-02.3: a cédula só expõe os textos anônimos e identifica a própria frase', () => {
  let state = play(game(), 2, { kind: 'write', text: 'Primeira' });
  state = play(state, 3, { kind: 'write', text: 'Segunda' });
  expect(phraseView(1, state, 1, 0)?.phase).toEqual({ kind: 'voted' });
  expect(phraseView(1, state, 2, 0)?.phase).toEqual({
    kind: 'voting',
    options: [
      { option: 0, text: 'Primeira', own: true },
      { option: 1, text: 'Segunda', own: false },
    ],
  });
  expect(
    readPhraseMessage({
      acao: 'adivinhe-a-frase',
      gameId: 1,
      turn: 0,
      action: { kind: 'next-round', reuse: true },
    }),
  ).toBeNull();
  expect(
    readPhraseMessage({
      acao: 'adivinhe-a-frase',
      gameId: 1,
      turn: 0,
      action: { kind: 'write', text: 'x'.repeat(161) },
    }),
  ).toBeNull();
});
