/** @jest-environment node */
import {
  applyPhraseAction,
  endPhraseGame,
  phraseGameQuery,
  startPhraseGame,
} from '../phrase-game-repository';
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
