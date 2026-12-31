import {
  advanceMostLikely,
  createMostLikelyGame,
  DEFAULT_MOST_LIKELY_CONFIG,
  endMostLikely,
  MAX_MOST_LIKELY_PLAYERS,
  voteMostLikely,
} from '../quem-e-mais-provavel';
import { bytesUtf8, MAX_BYTES_HOST } from './protocolo';
import {
  mostLikelyMessage,
  readMostLikelyMessage,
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

function start(resultMode: 'open' | 'hidden' = 'open') {
  return createMostLikelyGame(
    'game',
    room,
    players,
    players.map((p) => p.id),
    { ...DEFAULT_MOST_LIKELY_CONFIG, resultMode },
    bank,
    0,
    random,
  )!;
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

test('QMP-02: suggestions and writing have private replies and do not replace the active question', () => {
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
    expect(
      receiveMostLikely(game, room, 2, mostLikelyMessage(game.id, { kind: 'page', page: 40 })).reply,
    ).toBeNull();
  }
});

test('QMP-05: active match rejects requests for historical pages and finished match rejects writing', () => {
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
