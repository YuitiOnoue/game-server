/**
 * @jest-environment node
 */
import { DEFAULT_IMPOSTOR_CONFIG, nextToReveal } from '../../domain/impostor';
import { seededRandom } from '../../domain/random';
import {
  activeImpostorGameQuery,
  answerImpostorGuess,
  cancelImpostorGame,
  confirmImpostorReveal,
  dismissImpostorNotice,
  guessImpostorDuringRound,
  impostorGameByIdQuery,
  ImpostorError,
  loadImpostorConfig,
  saveImpostorConfig,
  startImpostorGame,
  voteImpostor,
} from '../impostor-repository';
import { createSession, removePlayer, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;
let ids: number[];
const word = { text: 'Praia', hint: 'Verão', authorId: null };

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bruno', 'Carla', 'Davi']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

it('sem configuração salva, usa o padrão', () => {
  expect(loadImpostorConfig(db, sessionId)).toEqual(DEFAULT_IMPOSTOR_CONFIG);
});

it('salva a última configuração na sessão (IMP-01.9)', () => {
  const config = { ...DEFAULT_IMPOSTOR_CONFIG, masterId: ids[0], impostorGetsHint: false };
  saveImpostorConfig(db, sessionId, config);
  expect(loadImpostorConfig(db, sessionId)).toEqual(config);
  saveImpostorConfig(db, sessionId, { ...config, voting: 'closed' });
  expect(loadImpostorConfig(db, sessionId).voting).toBe('closed');
});

it('o mestre que sai da sessão deixa de ser mestre', () => {
  saveImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, masterId: ids[0] });
  removePlayer(db, sessionId, ids[0]);
  expect(loadImpostorConfig(db, sessionId).masterId).toBeNull();
});

it('começa, salva cada confirmação e retoma do banco (IMP-08.1)', () => {
  saveImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, masterId: ids[0] });
  const id = startImpostorGame(db, sessionId, word, seededRandom(3));
  let state = impostorGameByIdQuery(db, id).get()!.state;
  expect(state.participants).toEqual(ids.slice(1));
  expect(state.impostors).toHaveLength(1);
  expect(nextToReveal(state)).toBe(ids[1]);

  confirmImpostorReveal(db, id);
  state = activeImpostorGameQuery(db, sessionId).get()!.state;
  expect(nextToReveal(state)).toBe(ids[2]);

  confirmImpostorReveal(db, id);
  confirmImpostorReveal(db, id);
  expect(impostorGameByIdQuery(db, id).get()!.state.phase).toBe('round');
});

it('não começa com configuração inválida nem com outra partida em andamento', () => {
  expect(() => startImpostorGame(db, sessionId, word)).toThrow(new ImpostorError('missingMaster'));
  saveImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, masterId: ids[0] });
  startImpostorGame(db, sessionId, word);
  expect(() => startImpostorGame(db, sessionId, word)).toThrow(new ImpostorError('alreadyPlaying'));
});

it('encerrar sem resultado libera uma nova partida', () => {
  saveImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, masterId: ids[0] });
  const id = startImpostorGame(db, sessionId, word);
  cancelImpostorGame(db, id);
  expect(activeImpostorGameQuery(db, sessionId).get()).toBeUndefined();
  expect(impostorGameByIdQuery(db, id).get()!.status).toBe('cancelled');
  // Partida encerrada não muda mais.
  expect(confirmImpostorReveal(db, id).revealed).toBe(0);
  expect(startImpostorGame(db, sessionId, word)).toBeGreaterThan(id);
});

describe('rodadas e votação (IMP-04, IMP-05, IMP-06)', () => {
  let id: number;
  let impostor: number;
  beforeEach(() => {
    saveImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, masterId: ids[0] });
    id = startImpostorGame(db, sessionId, word, seededRandom(3));
    for (let i = 0; i < 3; i++) confirmImpostorReveal(db, id);
    impostor = impostorGameByIdQuery(db, id).get()!.state.impostors[0];
  });

  it('eliminar o impostor pede o palpite; errar dá vitória aos inocentes', () => {
    expect(impostorGameByIdQuery(db, id).get()!.state.starterId).not.toBeNull();
    voteImpostor(db, id, impostor);
    expect(impostorGameByIdQuery(db, id).get()!.state.phase).toBe('guess');
    answerImpostorGuess(db, id, false);
    const row = impostorGameByIdQuery(db, id).get()!;
    expect(row.status).toBe('finished');
    expect(row.finishedAt).not.toBeNull();
    expect(row.state.result?.winner).toBe('innocents');
    expect(activeImpostorGameQuery(db, sessionId).get()).toBeUndefined();
  });

  it('o aviso da eliminação some depois do fim da partida', () => {
    const innocent = ids.slice(1).find((p) => p !== impostor)!;
    voteImpostor(db, id, innocent);
    expect(impostorGameByIdQuery(db, id).get()!.state.notice?.playerId).toBe(innocent);
    dismissImpostorNotice(db, id);
    const row = impostorGameByIdQuery(db, id).get()!;
    expect(row.state.notice).toBeNull();
    expect(row.state.result?.reason).toBe('impostorEscaped');
  });

  it('palpite durante a rodada confere se é impostor', () => {
    const innocent = ids.slice(1).find((p) => p !== impostor)!;
    expect(guessImpostorDuringRound(db, id, innocent, true)).toBe('notImpostor');
    expect(impostorGameByIdQuery(db, id).get()!.state.phase).toBe('round');
    expect(guessImpostorDuringRound(db, id, impostor, true)).toBeNull();
    expect(impostorGameByIdQuery(db, id).get()!.state.result?.reason).toBe('wordGuessed');
  });
});
