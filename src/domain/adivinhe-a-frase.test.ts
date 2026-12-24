import {
  createPhraseGame,
  pearlHighlights,
  PHRASE_REVEAL_MS,
  phrasePlayerOnTurn,
  playPhraseGame,
  type PhraseAction,
  type PhraseGame,
  type PhrasePearl,
} from './adivinhe-a-frase';
import {
  fitPearlsView,
  MAX_PEARLS_BYTES,
  pearlsView,
  phraseView,
  readPhraseMessage,
} from './online/adivinhe-a-frase';
import { lerTelaConvidado } from './online/lobby';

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
  // FRA-03.2: só o jogador da vez desiste.
  expect(play(guessing, 3, { kind: 'answer', guessed: false })).toBe(guessing);
  const revealed = play(guessing, 1, { kind: 'answer', guessed: false }, 4000);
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

test('RF-01.15: a cor do jogador da vez chega ao convidado', () => {
  const view = phraseView(1, game(), 2, 0, { 1: 4, 2: 5 });
  expect(view).toMatchObject({ turnName: 'Ana', turnColor: 4 });
  const sent = JSON.parse(JSON.stringify(view));
  expect(lerTelaConvidado(sent)).toEqual(view);
  // Sem cor válida, o jogo continua e o marcador fica neutro.
  expect(lerTelaConvidado({ ...sent, turnColor: 'azul' })).toEqual({
    ...sent,
    turnColor: undefined,
  });
});

const pearl = (changes: Partial<PhrasePearl> = {}): PhrasePearl => ({
  turnId: 1,
  turnName: 'Ana',
  authorId: 2,
  authorName: 'Bruno',
  text: 'Bora lá',
  votes: 1,
  elapsedMs: 1000,
  guessed: true,
  ...changes,
});

test('FRA-05.1: guarda só a frase vencedora de cada vez revelada, com autor, votos e tempo', () => {
  const guessing = voteOnTurn(game(), 'Opção A', 'Opção B', 1000);
  expect(guessing.pearls).toBeUndefined();
  const revealed = play(guessing, 1, { kind: 'answer', guessed: false }, 4000);
  expect(revealed.pearls).toEqual([
    {
      turnId: 1,
      turnName: 'Ana',
      authorId: 3,
      authorName: 'Carla',
      text: 'Opção B',
      votes: 1,
      elapsedMs: 3000,
      guessed: false,
    },
  ]);
  const next = play(revealed, 1, { kind: 'advance' }, 4000 + PHRASE_REVEAL_MS);
  const again = play(
    voteOnTurn(next, 'C', 'D', 10_000),
    1,
    { kind: 'answer', guessed: true },
    12_000,
  );
  expect(again.pearls).toMatchObject([{ guessed: false }, { turnId: 2, guessed: true }]);
});

test('FRA-05.2: mais rápido e mais demorado contam só os acertos', () => {
  const quick = pearl({ elapsedMs: 2000 });
  const slow = pearl({ elapsedMs: 9000 });
  const gaveUp = [
    pearl({ elapsedMs: 100, guessed: false }),
    pearl({ elapsedMs: 99_000, guessed: false }),
  ];
  expect(pearlHighlights([slow, ...gaveUp, quick])).toEqual({ fastest: quick, slowest: slow });
  expect(pearlHighlights([quick, ...gaveUp])).toEqual({ fastest: quick, slowest: null });
  expect(pearlHighlights(gaveUp)).toEqual({ fastest: null, slowest: null });
});

test('FRA-05.1: o convidado lê a tela do host e recusa dados inválidos', () => {
  const view = pearlsView([pearl(), pearl({ guessed: false })], { 1: 4 });
  expect(view.pearls[0]).toMatchObject({
    turn: { name: 'Ana', cor: 4 },
    author: { name: 'Bruno' },
  });
  const sent = JSON.parse(JSON.stringify(view));
  expect(lerTelaConvidado(sent)).toEqual(view);
  expect(lerTelaConvidado({ ...sent, pearls: [{ text: 'x' }] })).toBeNull();
  expect(lerTelaConvidado({ ...sent, fastest: 'Ana' })).toBeNull();
});

test('FRA-05.1: numa partida longa, a mensagem da sala leva as últimas frases que cabem', () => {
  const short = pearlsView([pearl()], {});
  expect(fitPearlsView(short)).toBe(short);
  const long = pearlsView(
    Array.from({ length: 80 }, (_, votes) => pearl({ votes, text: '😀'.repeat(80) })),
    {},
  );
  const fitted = fitPearlsView(long);
  expect(Buffer.byteLength(JSON.stringify(fitted))).toBeLessThanOrEqual(MAX_PEARLS_BYTES + 10);
  expect(fitted.pearls.length).toBeGreaterThan(10);
  expect(fitted.omitted + fitted.pearls.length).toBe(80);
  expect(fitted.pearls.at(-1)?.votes).toBe(79);
  expect(fitted.fastest).toEqual(long.fastest);
});

test('RF-14.9: a espera pela volta do host não conta no tempo da vez', () => {
  const guessing = voteOnTurn(game(), 'Primeira', 'Segunda', 1_000);
  const message = {
    acao: 'adivinhe-a-frase',
    gameId: 7,
    turn: guessing.turn,
    action: { kind: 'answer', guessed: true },
    esperaMs: 60_000,
  };
  const { action } = readPhraseMessage(message)!;
  const revealed = play(guessing, 2, action, 71_000);
  expect(revealed.phase).toMatchObject({ kind: 'reveal', endedAt: 71_000 });
  expect(revealed.pearls?.[0].elapsedMs).toBe(10_000);
  // Uma espera maior que a vez não vira tempo negativo.
  expect(play(guessing, 2, action, 31_000).pearls?.[0].elapsedMs).toBe(0);
});
