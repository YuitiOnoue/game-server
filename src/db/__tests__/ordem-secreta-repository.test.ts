/** @jest-environment node */
import {
  confirmSecretOrder,
  confirmSecretOrderNumber,
  revealSecretOrderNumber,
  setSecretOrder,
  type SecretOrderRound,
} from '../../domain/ordem-secreta';
import { seededRandom } from '../../domain/random';
import { createBackup, parseBackup, restoreBackup } from '../backup';
import { loadHistory } from '../history-repository';
import {
  activeSecretOrderQuery,
  cancelSecretOrderRound,
  secretOrderQuery,
  startSecretOrderRound,
  updateSecretOrderRound,
} from '../ordem-secreta-repository';
import { exportSession, hasRunningGame, importSession } from '../session-transfer';
import { addPlayer, createSession } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';

const theme = 'Sons, do mais baixo ao mais alto';

function start() {
  const db = createTestDatabase();
  const sessionId = createSession(db, 'Mesa', ['Ana', 'Bia', 'Caio']);
  const roundId = startSecretOrderRound(db, sessionId, theme, seededRandom(27))!;
  const change = (action: (state: SecretOrderRound) => SecretOrderRound) =>
    updateSecretOrderRound(db, sessionId, roundId, action);
  const round = () => secretOrderQuery(db, sessionId, roundId).get()!;
  return { db, sessionId, roundId, change, round };
}

function revealAll(game: ReturnType<typeof start>) {
  const { change, round } = game;
  for (const player of round().state.players) {
    change((state) => confirmSecretOrderNumber(state, player.id));
  }
  const byNumber = round()
    .state.players.map((p, index) => ({ ...p, index }))
    .sort((a, b) => a.number - b.number)
    .map(({ index }) => index);
  change((state) => confirmSecretOrder(setSecretOrder(state, byNumber)));
  for (let step = 0; step < byNumber.length; step++) {
    change((state) => revealSecretOrderNumber(state, step));
  }
}

test('ORD-04: retoma a rodada e registra o resultado coletivo uma vez', () => {
  const game = start();
  const { db, sessionId, roundId, change, round } = game;
  expect(startSecretOrderRound(db, sessionId, 'Outro tema')).toBe(roundId);
  expect(hasRunningGame(db, sessionId)).toBe(true);
  expect(exportSession(db, sessionId).tabelas.secret_order_rounds).toEqual([]);
  expect(loadHistory(db, sessionId)).toEqual([]);
  addPlayer(db, sessionId, 'Duda');
  revealAll(game);
  const completed = round();
  expect(completed.finishedAt).toBeInstanceOf(Date);
  change((state) => revealSecretOrderNumber(state, 2));
  cancelSecretOrderRound(db, sessionId, roundId);
  expect(round()).toEqual(completed);
  expect(activeSecretOrderQuery(db, sessionId).get()).toBeUndefined();
  expect(hasRunningGame(db, sessionId)).toBe(false);
  expect(loadHistory(db, sessionId)).toMatchObject([
    {
      game: 'Ordem Secreta',
      result: 'O grupo venceu',
      details: [`Tema: ${theme}`],
      participants: ['Ana', 'Bia', 'Caio'],
    },
  ]);

  const next = startSecretOrderRound(db, sessionId, theme)!;
  expect(next).not.toBe(roundId);
  expect(activeSecretOrderQuery(db, sessionId).get()?.state.players).toHaveLength(4);
  cancelSecretOrderRound(db, sessionId, next);
  expect(loadHistory(db, sessionId)).toHaveLength(1);
});

test('ORD-04.2: cópia de segurança restaura a distribuição sem sortear de novo', () => {
  const { db, sessionId, change, round } = start();
  change((state) => confirmSecretOrderNumber(state, state.players[0].id));
  const saved = round();
  const copy = parseBackup(JSON.stringify(createBackup(db, null)));
  const restored = createTestDatabase();
  restoreBackup(restored, copy);
  expect(activeSecretOrderQuery(restored, sessionId).get()).toEqual(saved);
});

test('ORD-04.1: o histórico acompanha a transferência da sessão com novos IDs', () => {
  const game = start();
  revealAll(game);
  const { db, sessionId } = game;
  const target = createTestDatabase();
  createSession(target, 'Outra mesa', ['Lia', 'Rui', 'Eva']);
  const transfer = importSession(target, JSON.parse(JSON.stringify(exportSession(db, sessionId))));
  const [entry] = loadHistory(db, sessionId);
  expect(loadHistory(target, transfer.sessionId)).toMatchObject([
    {
      game: entry.game,
      result: entry.result,
      participants: entry.participants,
      participantIds: entry.participantIds!.map(transfer.playerId),
    },
  ]);
});
