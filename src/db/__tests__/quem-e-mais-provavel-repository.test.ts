/** @jest-environment node */
import { mostLikelyMessage } from '../../domain/online/quem-e-mais-provavel';
import { DEFAULT_MOST_LIKELY_CONFIG } from '../../domain/quem-e-mais-provavel';
import { createBackup, parseBackup, restoreBackup } from '../backup';
import { loadHistory } from '../history-repository';
import { removalImpact } from '../player-removal';
import {
  activeMostLikely,
  controlMostLikely,
  mostLikelyGameQuery,
  mostLikelyQuestionsQuery,
  receiveMostLikelyAction,
  saveMostLikelyQuestions,
  startMostLikely,
  writeMostLikelyQuestion,
} from '../quem-e-mais-provavel-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';

/** RF-15.9: a cópia feita no meio da partida precisa ser aceita em qualquer fase. */
function expectBackupKeepsGame(db: ReturnType<typeof createTestDatabase>, sessionId: number) {
  const copy = createTestDatabase();
  restoreBackup(copy, parseBackup(JSON.stringify(createBackup(db, null))));
  expect(activeMostLikely(copy, sessionId)?.state).toEqual(activeMostLikely(db, sessionId)?.state);
}

function start() {
  const db = createTestDatabase();
  const sessionId = createSession(db, 'Noite', ['Ana', 'Bia', 'Caio']);
  const players = sessionPlayersQuery(db, sessionId).all();
  const setup = {
    roomCode: 'ABCDE',
    hostId: players[0].id,
    players,
    connectedIds: players.map((p) => p.id),
    config: { ...DEFAULT_MOST_LIKELY_CONFIG, resultMode: 'hidden' as const },
    bank: ['perder o voo'],
  };
  expect(startMostLikely(db, sessionId, { ...setup, connectedIds: [setup.hostId] })).toBeNull();
  const gameId = startMostLikely(db, sessionId, setup)!;
  expect(startMostLikely(db, sessionId, setup)).toBe(gameId);
  expectBackupKeepsGame(db, sessionId);
  expect(controlMostLikely(db, sessionId, gameId, 0, 'skip')?.phase).toBe('voting');
  return { db, sessionId, players, gameId };
}

test('QMP-04 e QMP-05: restaura a partida, guarda um único resumo e preserva o banco no backup', () => {
  const { db, sessionId, players, gameId } = start();
  const send = (player: number, action: Parameters<typeof mostLikelyMessage>[1]) =>
    receiveMostLikelyAction(
      db,
      sessionId,
      gameId,
      'ABCDE',
      player,
      mostLikelyMessage(String(gameId), action),
    );
  const winner = players[0].id;
  const vote = { kind: 'vote', round: 1, choice: winner } as const;
  send(winner, vote);
  expect(
    send(players[1].id, { kind: 'write', requestId: 1, text: 'preparar um café' }),
  ).toMatchObject({ accepted: true });
  expect(activeMostLikely(db, sessionId)?.state.votes).toHaveLength(1);
  expect(writeMostLikelyQuestion(db, 'sair cedo')).toBe(true);
  expectBackupKeepsGame(db, sessionId);

  send(winner, { ...vote, choice: players[1].id });
  for (const other of players.slice(1)) send(other.id, vote);
  controlMostLikely(db, sessionId, gameId, 1, 'end');
  controlMostLikely(db, sessionId, gameId, 1, 'end');
  const finished = mostLikelyGameQuery(db, sessionId, gameId).get()!;
  expect(finished.state.votes).toEqual([]);
  expect(finished.state.results[0]).toMatchObject({ mode: 'hidden', leaders: [winner] });
  expect(finished.state.results[0]).not.toHaveProperty('totals');
  expect(finished.state.results[0]).not.toHaveProperty('scorers');
  expect(loadHistory(db, sessionId)).toEqual([expect.objectContaining({ mostLikelyId: gameId })]);
  saveMostLikelyQuestions(db, finished.state, finished.state.contributions);
  saveMostLikelyQuestions(db, finished.state, finished.state.contributions);

  const restored = createTestDatabase();
  restoreBackup(restored, parseBackup(JSON.stringify(createBackup(db, null))));
  expect(loadHistory(restored, sessionId)).toEqual(loadHistory(db, sessionId));
  expect(mostLikelyQuestionsQuery(restored).all()).toHaveLength(2);
});

test('QMP-05: encerrar sem perguntas concluídas não cria histórico', () => {
  const { db, sessionId, gameId } = start();
  controlMostLikely(db, sessionId, gameId, 1, 'end');
  expect(mostLikelyGameQuery(db, sessionId, gameId).get()).toBeUndefined();
  expect(loadHistory(db, sessionId)).toHaveLength(0);
});

test('QMP-04: remover um participante avisa que a partida não continua sem a pessoa (RF-01.7)', () => {
  const { db, sessionId, players, gameId } = start();
  expect(removalImpact(db, sessionId, players[1].id)).toEqual({
    leaves: 0,
    blocks: ['Quem é mais provável?'],
  });
  controlMostLikely(db, sessionId, gameId, 1, 'end');
  expect(removalImpact(db, sessionId, players[1].id)).toBeNull();
});
