/**
 * @jest-environment node
 */
import { DEFAULT_IMPOSTOR_CONFIG } from '../../domain/impostor';
import type { MatchConfig } from '../../domain/match';
import { seededRandom } from '../../domain/random';
import { DEFAULT_SCORING } from '../../domain/scoring';
import { DEFAULT_TURN_RULES } from '../../domain/turns';
import { registerExternalResult } from '../external-results-repository';
import {
  adjustFodinhaValue,
  closeFodinhaRound,
  endFodinha,
  startFodinha,
} from '../fodinha-repository';
import { loadHistory } from '../history-repository';
import {
  answerImpostorGuess,
  cancelImpostorGame,
  confirmImpostorReveal,
  impostorGameByIdQuery,
  saveImpostorConfig,
  startImpostorGame,
  voteImpostor,
} from '../impostor-repository';
import { applyMatchAction, startMatch } from '../matches-repository';
import {
  archiveSession,
  createSession,
  deleteArchivedSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { saveDraw } from '../teams-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

const config: MatchConfig = {
  turnUnit: 'player',
  rules: DEFAULT_TURN_RULES,
  scoring: { ...DEFAULT_SCORING, win: { winner: 'highest', end: { type: 'manual' } } },
};

let db: AppDatabase;
let sessionId: number;
let ids: number[];

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bruno', 'Carla', 'Davi']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

function playMatch(gameName?: string) {
  const id = startMatch(
    db,
    sessionId,
    { config, players: ids.slice(0, 2), teams: [] },
    { gameName },
  );
  applyMatchAction(db, id, { type: 'addPoints', key: `p:${ids[1]}`, delta: 3 });
  applyMatchAction(db, id, { type: 'finish' });
  return id;
}

it('sem partidas, o histórico fica vazio', () => {
  expect(loadHistory(db, sessionId)).toEqual([]);
});

it('mostra a partida encerrada com jogo, participantes, resultado e colocação (RF-09.1)', () => {
  playMatch('Uno');
  const [entry] = loadHistory(db, sessionId);
  expect(entry).toMatchObject({
    kind: 'match',
    sessionId,
    game: 'Uno',
    result: 'Bruno venceu',
    details: ['1º Bruno (3) · 2º Ana (0)'],
    participants: ['Ana', 'Bruno'],
  });
  expect(entry.at).toBeInstanceOf(Date);
});

it('partida sem nome de jogo aparece como "Partida livre"; em andamento não entra', () => {
  playMatch();
  startMatch(db, sessionId, { config, players: ids, teams: [] });
  const history = loadHistory(db, sessionId);
  expect(history).toHaveLength(1);
  expect(history[0].game).toBe('Partida livre');
});

it('quem saiu da sessão continua com o nome guardado na partida', () => {
  playMatch('Uno');
  removePlayer(db, sessionId, ids[1]);
  expect(loadHistory(db, sessionId)[0].participants).toEqual(['Ana', 'Bruno']);
});

it('inclui Impostor encerrado e o encerrado no meio como sem vencedor (RF-05.11)', () => {
  saveImpostorConfig(db, sessionId, {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master',
    masterId: ids[0],
  });
  const word = { text: 'Praia', hint: 'Lugar', authorId: null };
  const id = startImpostorGame(db, sessionId, word, seededRandom(3));
  for (let i = 0; i < 3; i++) confirmImpostorReveal(db, id);
  const impostor = impostorGameByIdQuery(db, id).get()!.state.impostors[0];
  voteImpostor(db, id, impostor);
  answerImpostorGuess(db, id, false);
  const cancelled = startImpostorGame(db, sessionId, word, seededRandom(4));
  cancelImpostorGame(db, cancelled);

  const history = loadHistory(db, sessionId);
  expect(history).toHaveLength(2);
  const won = history.find((e) => e.key === `impostor-${id}`)!;
  expect(won).toMatchObject({ kind: 'impostor', game: 'Impostor' });
  expect(won.result).toMatch(/^Inocentes venceram: /);
  expect(won.details).toContain('Palavra: Praia');
  expect(won.participants).toEqual(['Bruno', 'Carla', 'Davi']);
  const stopped = history.find((e) => e.key === `impostor-${cancelled}`)!;
  expect(stopped).toMatchObject({ kind: 'impostor', result: 'Sem vencedor (interrompida)' });
});

it('inclui o resultado de jogo fora do app (RF-02.10)', () => {
  saveDraw(db, sessionId, 'random', [
    [ids[0], ids[1]],
    [ids[2], ids[3]],
  ]);
  registerExternalResult(db, sessionId, { gameName: 'Truco', winnerTeam: 1 });
  expect(loadHistory(db, sessionId)[0]).toMatchObject({
    kind: 'external',
    game: 'Truco',
    result: 'Time 2 venceu',
    details: ['Time 1: Ana e Bruno', 'Time 2: Carla e Davi'],
  });
});

it('guarda a Fodinha ao encerrar, com a colocação por vidas (RF-09.4)', () => {
  startFodinha(db, sessionId, 3);
  adjustFodinhaValue(db, sessionId, ids[0], 'lives', -2);
  adjustFodinhaValue(db, sessionId, ids[2], 'lives', -1);
  closeFodinhaRound(db, sessionId, Object.fromEntries(ids.map((id) => [id, 0])));
  endFodinha(db, sessionId);
  expect(loadHistory(db, sessionId)[0]).toMatchObject({
    kind: 'fodinha',
    game: 'Fodinha',
    result: 'Empate: Bruno e Davi',
    details: [
      '1º Bruno (3 vidas) · 1º Davi (3 vidas) · 3º Carla (2 vidas) · 4º Ana (1 vida)',
      '1 rodada',
    ],
    participants: ['Ana', 'Bruno', 'Carla', 'Davi'],
  });
});

it('Fodinha encerrada sem nada jogado não vai para o histórico', () => {
  startFodinha(db, sessionId, 3);
  endFodinha(db, sessionId);
  expect(loadHistory(db, sessionId)).toEqual([]);
});

it('mostra só as partidas da sessão, da mais recente para a mais antiga (RF-09.3)', () => {
  playMatch('Uno');
  playMatch('Truco');
  const other = createSession(db, 'Domingo', ['Eva', 'Fábio']);
  const otherIds = sessionPlayersQuery(db, other)
    .all()
    .map((p) => p.id);
  const id = startMatch(
    db,
    other,
    { config, players: otherIds, teams: [] },
    { gameName: 'Dominó' },
  );
  applyMatchAction(db, id, { type: 'finish' });

  const mine = loadHistory(db, sessionId);
  expect(mine.map((e) => e.game).sort()).toEqual(['Truco', 'Uno']);
  expect(mine[0].at.getTime()).toBeGreaterThanOrEqual(mine[1].at.getTime());
  expect(loadHistory(db, other).map((e) => e.game)).toEqual(['Dominó']);
});

it('sessão arquivada continua no histórico; excluída sai (RF-01.5)', () => {
  playMatch('Uno');
  archiveSession(db, sessionId);
  expect(loadHistory(db, sessionId)).toHaveLength(1);
  deleteArchivedSession(db, sessionId);
  expect(loadHistory(db, sessionId)).toEqual([]);
});
