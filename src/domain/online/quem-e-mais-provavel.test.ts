import {
  advanceMostLikely,
  createMostLikelyGame,
  DEFAULT_MOST_LIKELY_CONFIG,
  endMostLikely,
  MAX_MOST_LIKELY_PENDING_PER_PLAYER,
  MAX_MOST_LIKELY_PLAYERS,
  skipMostLikely,
  voteMostLikely,
  type MostLikelyConfig,
} from '../quem-e-mais-provavel';
import { aoReceberTela, continuaSemHost, momentoDaTela } from './jogada';
import { lerTelaConvidado } from './lobby';
import { bytesUtf8, MAX_BYTES_HOST } from './protocolo';
import {
  lerTelaMostLikely,
  mostLikelyMessage,
  readMostLikelyMessage,
  readMostLikelyReply,
  receiveMostLikely,
  telaMostLikely,
} from './quem-e-mais-provavel';

const random = () => 0;
const players = Array.from({ length: MAX_MOST_LIKELY_PLAYERS }, (_, index) => ({
  id: index + 1,
  name: 'Jogador ' + (index + 1) + ' 🧩',
}));
const bank = Array.from({ length: 40 }, (_, index) => 'inventar a brincadeira ' + index);
const room = 'ABCDE';

function writing(resultMode: 'open' | 'hidden' = 'open', seconds: MostLikelyConfig['seconds'] = 0) {
  return createMostLikelyGame(
    'game',
    room,
    players,
    players.map((p) => p.id),
    { ...DEFAULT_MOST_LIKELY_CONFIG, resultMode, seconds },
    bank,
  )!;
}

function start(...config: Parameters<typeof writing>) {
  return skipMostLikely(writing(...config), 0, 0, random);
}

test('QMP-03: host validates room, match, round, membership and authenticated voter', () => {
  const game = start();
  const message = mostLikelyMessage(game.id, { kind: 'vote', round: game.round, choice: 1 });
  expect(receiveMostLikely(game, 'FGHJK', 2, message).game).toBe(game);
  expect(receiveMostLikely(game, room, 99, message).game).toBe(game);
  expect(receiveMostLikely(game, room, 2, { ...message, gameId: 'old' }).game).toBe(game);
  expect(
    readMostLikelyMessage({ ...message, action: { kind: 'vote', round: 1, choice: -1 } }),
  ).toBeNull();
  const next = receiveMostLikely(game, room, 2, { ...message, playerId: 1 }).game;
  expect(next.votes).toEqual([{ voter: 2, choice: 1 }]);
  expect(receiveMostLikely(next, room, 2, message).game).toBe(next);
  expect(telaMostLikely(next, 1)?.confirmed).toBe(false);
  expect(telaMostLikely(next, 2)?.confirmed).toBe(true);
});

test('QMP-02: private replies do not replace the active question', () => {
  const game = start();
  const request = mostLikelyMessage(game.id, { kind: 'suggestions', requestId: 1 });
  const suggestions = receiveMostLikely(game, room, 2, request, random);
  expect(suggestions.game).toBe(game);
  expect(suggestions.reply).toMatchObject({ kind: 'suggestions', requestId: 1 });
  if (suggestions.reply?.kind !== 'suggestions') throw new Error('Sugestões ausentes');
  expect(suggestions.reply.questions).toHaveLength(5);
  const write = mostLikelyMessage(game.id, {
    kind: 'write',
    requestId: 2,
    text: 'inventar um esporte',
  });
  const accepted = receiveMostLikely(game, room, 2, write);
  expect(accepted.reply).toMatchObject({ kind: 'written', accepted: true, requestId: 2 });
  expect(accepted.game.question).toBe(game.question);
  expect(receiveMostLikely(accepted.game, room, 2, write).reply).toMatchObject({
    kind: 'written',
    accepted: false,
  });
  expect(telaMostLikely(accepted.game, 1)).not.toHaveProperty('contributions');
});

test('QMP-02: a fase de escrita chega ao convidado e termina na última pergunta', () => {
  let game = writing();
  const view = telaMostLikely(game, 2)!;
  expect(view).toMatchObject({ phase: 'writing', round: 0, confirmed: false });
  expect(lerTelaMostLikely(JSON.parse(JSON.stringify(view)))).toEqual(view);
  expect(lerTelaMostLikely({ ...view, phase: 'voting' })).toBeNull();
  for (const { id } of players) {
    expect(game.phase).toBe('writing');
    const text = `inventar o esporte ${id}`;
    const message = mostLikelyMessage(game.id, { kind: 'write', requestId: id, text });
    const received = receiveMostLikely(game, room, id, message, random, 0);
    expect(received.reply).toMatchObject({ kind: 'written', accepted: true });
    game = received.game;
  }
  expect(game).toMatchObject({ phase: 'voting', round: 1 });
});

test('QMP-02: limita as contribuições pendentes só para o autor e libera vagas no sorteio', () => {
  let game = start();
  const submit = (playerId: number, requestId: number) => {
    const message = mostLikelyMessage(game.id, {
      kind: 'write',
      requestId,
      text: `inventar o esporte ${requestId}`,
    });
    return receiveMostLikely(game, room, playerId, message);
  };
  const limit = MAX_MOST_LIKELY_PENDING_PER_PLAYER;
  for (let i = 1; i <= limit; i++) {
    const { game: next, reply } = submit(2, i);
    expect(reply).toMatchObject({ kind: 'written', accepted: true, requestId: i });
    game = next;
  }
  game = JSON.parse(JSON.stringify(game));
  const extra = submit(2, limit + 1);
  expect(extra.game).toBe(game);
  expect(extra.reply).toMatchObject({ kind: 'written', accepted: false });

  const other = submit(3, limit + 2);
  expect(other.reply).toMatchObject({ kind: 'written', accepted: true });
  game = skipMostLikely(other.game, game.round, 0, random);
  expect(game.question).toBe('Quem é mais provável de inventar o esporte 1?');
  expect(submit(2, limit + 1).reply).toMatchObject({ kind: 'written', accepted: true });
  expect(telaMostLikely(game, 3)).not.toHaveProperty('pendingContributionAuthors');
});

test('QMP-05: long matches fit the room envelope and every result is accessible by page', () => {
  for (const resultMode of ['open', 'hidden'] as const) {
    let game = start(resultMode);
    while (game.phase === 'voting') {
      const { id, round } = game;
      game = players.reduce((state, p) => voteMostLikely(state, id, round, p.id, 1), game);
      const view = telaMostLikely(game, 2);
      expect(view?.results).toHaveLength(1);
      expect(view?.scores === undefined).toBe(resultMode === 'hidden');
      expect(
        bytesUtf8(JSON.stringify({ t: 'para', aparelho: '0123456789ab', dados: view })),
      ).toBeLessThan(MAX_BYTES_HOST);
      game = advanceMostLikely(game, round, 0, random);
      if (game.phase === 'writing') game = skipMostLikely(game, round, 0, random);
    }
    expect(game.results).toHaveLength(40);
    for (let page = 0; page < game.results.length; page++) {
      const message = mostLikelyMessage(game.id, { kind: 'page', page });
      const { reply } = receiveMostLikely(game, room, 2, message);
      expect(reply?.kind).toBe('view');
      if (reply?.kind !== 'view') throw new Error('Página ausente');
      expect(reply.view.results).toEqual([game.results[page]]);
      expect(reply.view.resultCount).toBe(40);
      expect(reply.view.scores).toEqual(game.scores);
      expect(
        bytesUtf8(JSON.stringify({ t: 'para', aparelho: '0123456789ab', dados: reply.view })),
      ).toBeLessThan(MAX_BYTES_HOST);
      if (resultMode === 'hidden') {
        expect(reply.view.results[0]).not.toHaveProperty('totals');
        expect(reply.view.results[0]).not.toHaveProperty('scorers');
      }
    }
    const invalid = mostLikelyMessage(game.id, { kind: 'page', page: 40 });
    expect(receiveMostLikely(game, room, 2, invalid).reply).toBeNull();
  }
});

test('QMP-05: only finished matches allow pages; writing stops at the end', () => {
  const game = start('hidden');
  expect(
    receiveMostLikely(game, room, 2, mostLikelyMessage(game.id, { kind: 'page', page: 0 })).reply,
  ).toBeNull();
  expect(
    receiveMostLikely(
      endMostLikely(game),
      room,
      2,
      mostLikelyMessage(game.id, { kind: 'write', requestId: 1, text: 'cantar' }),
    ).reply,
  ).toBeNull();
});

test('QMP-03: guest reconstructs public fields and never retains hidden details', () => {
  const game = start('hidden');
  const result = players.reduce(
    (state, p) => voteMostLikely(state, game.id, game.round, p.id, 1),
    game,
  );
  const view = telaMostLikely(result, 2)!;
  expect(lerTelaMostLikely(JSON.parse(JSON.stringify(view)))).toEqual(view);
  const received = {
    ...view,
    votes: [{ voter: 2, choice: 1 }],
    scores: result.scores,
    results: [{ ...view.results[0], totals: [{ id: 1, votes: 25 }], scorers: [2] }],
  };
  const parsed = lerTelaMostLikely(received);
  expect(parsed).toEqual(view);
  expect(parsed).not.toHaveProperty('votes');
  expect(parsed?.scores).toBeUndefined();
  expect(lerTelaMostLikely({ ...view, results: [view.results[0], view.results[0]] })).toBeNull();
});

test('QMP-05: reader preserves open results and rejects invalid result pages', () => {
  const game = start();
  const result = players.reduce(
    (state, p) => voteMostLikely(state, game.id, game.round, p.id, 1),
    game,
  );
  const view = telaMostLikely(endMostLikely(result), 2)!;
  expect(lerTelaMostLikely(view)).toEqual(view);
  expect(lerTelaMostLikely({ ...view, resultPage: 1 })).toBeNull();
  expect(lerTelaMostLikely({ ...view, scores: [] })).toBeNull();
  expect(readMostLikelyReply({ kind: 'view', view })).toEqual({ kind: 'view', view });
});

test('QMP-02: validates private responses without retaining unexpected fields', () => {
  const reply = {
    kind: 'suggestions',
    gameId: 'game',
    requestId: 1,
    questions: ['cantar'],
    votes: [],
  };
  expect(readMostLikelyReply(reply)).toEqual({
    kind: 'suggestions',
    gameId: 'game',
    requestId: 1,
    questions: ['Quem é mais provável de cantar?'],
  });
  expect(readMostLikelyReply({ ...reply, questions: ['cantar', 'cantar'] })).toBeNull();
});

test('QMP-04: guest receives the time remaining when the host sends the view', () => {
  const game = start('open', 15);
  const view = telaMostLikely(game, 2, 0, 5_123)!;
  expect(view.remainingMs).toBe(9_877);
  expect(view).not.toHaveProperty('deadline');
  expect(lerTelaMostLikely(JSON.parse(JSON.stringify(view)))).toEqual(view);
  expect(lerTelaMostLikely({ ...view, remainingMs: -1 })).toBeNull();
  expect(telaMostLikely(game, 2, 0, 16_000)?.remainingMs).toBe(0);
  expect(telaMostLikely(start(), 2)?.remainingMs).toBeNull();
  expect(telaMostLikely(endMostLikely(game), 2)?.remainingMs).toBeNull();
});

test('RF-14.14: o lobby lê os campos públicos da tela de Quem é mais provável?', () => {
  const view = telaMostLikely(start(), 2)!;
  expect(lerTelaMostLikely(view)).toEqual(view);
  expect(lerTelaConvidado(view)).toEqual(view);
});

test('QMP-04: reconnect resends a pending vote only for the same match and round', () => {
  const game = start();
  const view = telaMostLikely(game, 2)!;
  expect(continuaSemHost(view)).toBe(true);
  const momento = momentoDaTela(view)!;
  const dados = mostLikelyMessage(game.id, { kind: 'vote', round: game.round, choice: 1 });
  const saved = { momento, dados, em: 0 };
  expect(aoReceberTela(saved, view)).toBe('reenviar');
  const confirmed = receiveMostLikely(game, room, 2, dados).game;
  expect(aoReceberTela(saved, telaMostLikely(confirmed, 2)!)).toBe('largar');
  expect(aoReceberTela(saved, { ...view, id: 'other' })).toBe('largar');
  expect(aoReceberTela(saved, { ...view, round: view.round + 1 })).toBe('largar');
});
