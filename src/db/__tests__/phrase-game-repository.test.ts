/** @jest-environment node */
import {
  applyPhraseAction,
  endPhraseGame,
  phraseGameQuery,
  phraseResultQuery,
  startPhraseGame,
} from '../phrase-game-repository';
import { loadHistory } from '../history-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';

test('FRA-01.3: guarda o progresso e rejeita mensagens de uma partida encerrada', () => {
  const db = createTestDatabase();
  const session = createSession(db, 'Noite', ['Ana', 'Bruno', 'Carla']);
  const players = sessionPlayersQuery(db, session)
    .all()
    .map(({ id, name }) => ({ id, name }));
  const [ana, bruno, carla] = players;
  const id = startPhraseGame(db, session, 'ABCD2', players, ana.id)!;
  applyPhraseAction(db, session, id, bruno.id, 0, { kind: 'write', text: 'Bora' });
  expect(startPhraseGame(db, session, 'ABCD2', players, ana.id)).toBe(id);
  expect(phraseGameQuery(db, session).get()?.state.phase).toMatchObject({
    kind: 'writing',
    phrases: [{ authorId: bruno.id, text: 'Bora' }],
  });

  const newId = startPhraseGame(db, session, 'ABCD3', players, ana.id)!;
  expect(newId).not.toBe(id);
  applyPhraseAction(db, session, id, carla.id, 0, { kind: 'write', text: 'Tarde demais' });
  endPhraseGame(db, session, id);
  expect(phraseGameQuery(db, session).get()).toMatchObject({
    id: newId,
    roomCode: 'ABCD3',
    state: { phase: { kind: 'writing', phrases: [] } },
  });
  endPhraseGame(db, session, newId);
  expect(phraseGameQuery(db, session).get()).toBeUndefined();
});

test('FRA-05.3 e RF-09.5: encerrar guarda as frases reveladas no histórico da sessão', () => {
  const db = createTestDatabase();
  const session = createSession(db, 'Noite', ['Ana', 'Bruno', 'Carla']);
  const players = sessionPlayersQuery(db, session)
    .all()
    .map(({ id, name }) => ({ id, name }));
  const [ana, bruno, carla] = players;
  const start = () => startPhraseGame(db, session, 'ABCD2', players, ana.id)!;
  const revealFirst = (id: number) => {
    const act = (player: number, action: Parameters<typeof applyPhraseAction>[5], now = 0) =>
      applyPhraseAction(db, session, id, player, 0, action, now);
    act(bruno.id, { kind: 'write', text: 'Bora' });
    act(carla.id, { kind: 'write', text: 'Fechou' });
    const { phase } = phraseGameQuery(db, session).get()!.state;
    const mine = phase.kind === 'voting' && phase.phrases[0].authorId === bruno.id ? 0 : 1;
    act(bruno.id, { kind: 'vote', option: 1 - mine });
    act(carla.id, { kind: 'vote', option: mine }, 1000);
    act(bruno.id, { kind: 'answer', guessed: true }, 13_000);
  };

  expect(endPhraseGame(db, session, start())).toBeNull();
  expect(loadHistory(db, session)).toEqual([]);

  const id = start();
  revealFirst(id);
  const resultId = endPhraseGame(db, session, id)!;
  expect(phraseGameQuery(db, session).get()).toBeUndefined();
  expect(phraseResultQuery(db, session, resultId).get()?.pearls).toMatchObject([
    { turnName: 'Ana', elapsedMs: 12_000, guessed: true, votes: 1 },
  ]);
  expect(phraseResultQuery(db, session + 1, resultId).get()).toBeUndefined();
  expect(loadHistory(db, session)).toMatchObject([
    {
      kind: 'phrase',
      game: 'Adivinhe a frase',
      result: '1 de 1 frase adivinhada',
      details: ['Acerto mais rápido: Ana (0:12)'],
      participants: ['Ana', 'Bruno', 'Carla'],
      pearlsId: resultId,
    },
  ]);

  // Partida deixada para trás por uma sala nova também vai para o histórico.
  revealFirst(start());
  startPhraseGame(db, session, 'ABCD3', players, ana.id);
  expect(loadHistory(db, session)).toHaveLength(2);
});
