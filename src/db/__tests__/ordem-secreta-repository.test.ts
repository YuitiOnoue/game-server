/** @jest-environment node */
import { confirmarOrdemPelaSala } from '../../domain/online/ordem-secreta';
import {
  canSwapSecretOrder,
  confirmSecretOrder,
  confirmSecretOrderNumber,
  revealSecretOrderNumber,
  setSecretOrder,
  swapSecretOrder,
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

function start(roomCode?: string, allowSwap?: boolean) {
  const db = createTestDatabase();
  const sessionId = createSession(db, 'Mesa', ['Ana', 'Bia', 'Caio']);
  const roundId = startSecretOrderRound(db, sessionId, theme, {
    random: seededRandom(27),
    roomCode,
    allowSwap,
  })!;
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

test('ORD-05.1: mantém a ordem inicial sorteada na rodada online e na cópia de segurança', () => {
  const db = createTestDatabase();
  const sessionId = createSession(db, 'Mesa', ['Ana', 'Bia', 'Caio']);
  const roundId = startSecretOrderRound(db, sessionId, theme, {
    random: () => 0,
    roomCode: 'ABCDE',
    shuffleOrder: true,
  });
  expect(startSecretOrderRound(db, sessionId, theme)).toBe(roundId);
  const restored = createTestDatabase();
  restoreBackup(restored, parseBackup(JSON.stringify(createBackup(db, null))));
  expect(activeSecretOrderQuery(restored, sessionId).get()?.state).toMatchObject({
    order: [1, 2, 0],
    shuffleOrder: true,
  });
});

test('ORD-04.1 e ORD-05: o histórico e as confirmações acompanham a sessão com novos IDs', () => {
  const game = start('ABCDE');
  revealAll(game);
  const { db, sessionId } = game;
  const target = createTestDatabase();
  createSession(target, 'Outra mesa', ['Lia', 'Rui', 'Eva']);
  const transfer = importSession(target, JSON.parse(JSON.stringify(exportSession(db, sessionId))));
  const [entry] = loadHistory(db, sessionId);
  const [copied] = exportSession(target, transfer.sessionId).tabelas.secret_order_rounds ?? [];
  expect(copied.state).toMatchObject({
    online: { seen: game.round().state.online?.seen.map(transfer.playerId) },
  });
  expect(loadHistory(target, transfer.sessionId)).toMatchObject([
    {
      game: entry.game,
      result: entry.result,
      participants: entry.participants,
      participantIds: entry.participantIds!.map(transfer.playerId),
    },
  ]);
});

test('ORD-05: a rodada mista mantém as confirmações e registra o resultado uma vez', () => {
  const game = start('ABCDE');
  const { db, sessionId, roundId, round, change } = game;
  const [ana, bia, caio] = round().state.players;
  const dados = { acao: 'ordem-secreta-vi', rodada: roundId };
  change((state) => confirmarOrdemPelaSala(state, 'ABCDE', roundId, bia.id, dados));
  change((state) => confirmarOrdemPelaSala(state, 'ABCDE', roundId, bia.id, dados));
  change((state) => confirmarOrdemPelaSala(state, 'FGHJK', roundId, caio.id, dados));
  change((state) => confirmSecretOrderNumber(state, ana.id));
  const active = activeSecretOrderQuery(db, sessionId).get()!;
  expect(active.state.online).toEqual({ roomCode: 'ABCDE', seen: [bia.id, ana.id] });
  expect(active.state.phase).toBe('distribuir');
  expect(active.state.players).toEqual([ana, bia, caio]);
  expect(hasRunningGame(db, sessionId)).toBe(true);

  revealAll(game);
  change((state) => revealSecretOrderNumber(state, 2));
  expect(loadHistory(db, sessionId)).toHaveLength(1);
  expect(hasRunningGame(db, sessionId)).toBe(false);
});

test.each([true, false])('ORD-04.2: restaura a opção de troca %s na rodada', (allowSwap) => {
  const { db, sessionId, roundId, change, round } = start('ABCDE', allowSwap);
  expect(round().state.allowSwap).toBe(allowSwap);
  expect(startSecretOrderRound(db, sessionId, theme, { allowSwap: !allowSwap })).toBe(roundId);
  expect(round().state.allowSwap).toBe(allowSwap);
  for (const player of round().state.players) {
    change((state) => confirmSecretOrderNumber(state, player.id));
  }
  change(confirmSecretOrder);
  change((state) => revealSecretOrderNumber(state, 0));
  const restored = createTestDatabase();
  restoreBackup(restored, parseBackup(JSON.stringify(createBackup(db, null))));
  const saved = activeSecretOrderQuery(restored, sessionId).get()!;
  expect(saved.state).toEqual(round().state);
  expect(canSwapSecretOrder(saved.state)).toBe(allowSwap);
});

test('ORD-04.2: restaura uma rodada antiga que já trocou nomes', () => {
  const { db, sessionId, change, round } = start(undefined, true);
  for (const player of round().state.players) {
    change((state) => confirmSecretOrderNumber(state, player.id));
  }
  change(confirmSecretOrder);
  change((state) => revealSecretOrderNumber(state, 0));
  change((state) => {
    const legacy = { ...swapSecretOrder(state, 1, 2) };
    delete legacy.allowSwap;
    return legacy;
  });
  const saved = round();
  expect(saved.state.swapped).toBe(true);
  const restored = createTestDatabase();
  restoreBackup(restored, parseBackup(JSON.stringify(createBackup(db, null))));
  expect(activeSecretOrderQuery(restored, sessionId).get()).toEqual(saved);
  expect(canSwapSecretOrder(saved.state)).toBe(false);
});
