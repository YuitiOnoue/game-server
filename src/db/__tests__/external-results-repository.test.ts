/**
 * @jest-environment node
 */
import {
  registerExternalResult,
  resultForDrawQuery,
  sessionExternalResultsQuery,
  undoExternalResult,
} from '../external-results-repository';
import {
  archiveSession,
  createSession,
  deleteArchivedSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { lastDrawQuery, saveDraw } from '../teams-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;
let ids: number[];

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Domingo', ['Ana', 'Bruno', 'Carla', 'Duda']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

const drawTeams = () =>
  saveDraw(db, sessionId, 'random', [
    [ids[0], ids[1]],
    [ids[2], ids[3]],
  ]);

describe('resultado de jogo fora do app (RF-02.10)', () => {
  it('não registra sem sorteio', () => {
    expect(registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 0 })).toEqual({
      ok: false,
      error: 'noDraw',
    });
  });

  it('registra o vencedor com os times do sorteio e o nome do jogo opcional', () => {
    const drawId = drawTeams();
    const res = registerExternalResult(db, sessionId, { gameName: '  Futebol ', winnerTeam: 1 });
    expect(res.ok).toBe(true);
    const row = resultForDrawQuery(db, drawId).get();
    expect(row).toMatchObject({ gameName: 'Futebol', winnerTeam: 1, drawId });
    expect(row?.teams.map((t) => t.map((m) => m.name))).toEqual([
      ['Ana', 'Bruno'],
      ['Carla', 'Duda'],
    ]);
  });

  it('aceita empate e nome vazio', () => {
    drawTeams();
    registerExternalResult(db, sessionId, { gameName: ' ', winnerTeam: null });
    expect(sessionExternalResultsQuery(db, sessionId).get()).toMatchObject({
      gameName: null,
      winnerTeam: null,
    });
  });

  it('guarda as partidas do mesmo sorteio e desfaz só a mais recente', () => {
    const drawId = drawTeams();
    registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 0 });
    registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 1 });
    expect(sessionExternalResultsQuery(db, sessionId).all()).toHaveLength(2);
    expect(resultForDrawQuery(db, drawId).get()?.winnerTeam).toBe(1);
    expect(undoExternalResult(db, sessionId)).toBe(true);
    expect(resultForDrawQuery(db, drawId).get()?.winnerTeam).toBe(0);
    expect(sessionExternalResultsQuery(db, sessionId).all()).toHaveLength(1);
  });

  it('recusa time inexistente ou vazio', () => {
    drawTeams();
    removePlayer(db, sessionId, ids[2]);
    removePlayer(db, sessionId, ids[3]);
    expect(registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 1 })).toEqual({
      ok: false,
      error: 'invalidTeam',
    });
    expect(registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 5 })).toEqual({
      ok: false,
      error: 'invalidTeam',
    });
  });

  it('desfazer vale até o próximo sorteio', () => {
    drawTeams();
    registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 0 });
    expect(undoExternalResult(db, sessionId)).toBe(true);
    expect(sessionExternalResultsQuery(db, sessionId).all()).toHaveLength(0);

    registerExternalResult(db, sessionId, { gameName: 'Vôlei', winnerTeam: 1 });
    const newDraw = drawTeams();
    // O resultado continua na sessão, mas solto do sorteio: não dá mais para desfazer.
    expect(undoExternalResult(db, sessionId)).toBe(false);
    const rows = sessionExternalResultsQuery(db, sessionId).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].drawId).toBeNull();
    expect(resultForDrawQuery(db, newDraw).get()).toBeUndefined();
    expect(lastDrawQuery(db, sessionId).get()?.id).toBe(newDraw);
    // O novo sorteio aceita um novo resultado.
    expect(registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 0 }).ok).toBe(true);
  });

  it('guarda o nome de quem saiu da sessão depois do registro', () => {
    drawTeams();
    registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 0 });
    removePlayer(db, sessionId, ids[0]);
    expect(sessionExternalResultsQuery(db, sessionId).get()?.teams[0]).toEqual([
      { playerId: ids[0], name: 'Ana' },
      { playerId: ids[1], name: 'Bruno' },
    ]);
  });

  it('some ao excluir a sessão', () => {
    drawTeams();
    registerExternalResult(db, sessionId, { gameName: '', winnerTeam: 0 });
    archiveSession(db, sessionId);
    deleteArchivedSession(db, sessionId);
    expect(sessionExternalResultsQuery(db, sessionId).all()).toHaveLength(0);
  });
});
