/**
 * @jest-environment node
 */
import { players, teamDraws } from '../schema';
import {
  archiveSession,
  createSession,
  deleteArchivedSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import {
  DEFAULT_DRAW_SETTINGS,
  drawMembersQuery,
  getDrawSettings,
  groupMembersByTeam,
  lastDrawQuery,
  saveDraw,
  saveDrawSettings,
} from '../teams-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;
let ids: number[];

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Truco', ['Ana', 'Bruno', 'Carla', 'Duda']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

function lastTeams() {
  const draw = lastDrawQuery(db, sessionId).get();
  if (!draw) return null;
  return groupMembersByTeam(draw.teamCount, drawMembersQuery(db, draw.id).all()).map((team) =>
    team.map((m) => m.name),
  );
}

describe('configuração do sorteio', () => {
  it('retorna o padrão quando nunca foi salva', () => {
    expect(getDrawSettings(db, sessionId)).toEqual(DEFAULT_DRAW_SETTINGS);
  });

  it('salva e substitui, inclusive as restrições em JSON', () => {
    const settings = {
      ...DEFAULT_DRAW_SETTINGS,
      sizingValue: 3,
      constraints: { fixed: { [ids[0]]: 1 }, together: [[ids[1], ids[2]]], apart: [] },
    };
    saveDrawSettings(db, sessionId, settings);
    expect(getDrawSettings(db, sessionId)).toEqual(settings);

    saveDrawSettings(db, sessionId, { ...settings, mode: 'manual' });
    expect(getDrawSettings(db, sessionId).mode).toBe('manual');
  });
});

describe('último sorteio (RF-02.9)', () => {
  it('não existe antes do primeiro sorteio', () => {
    expect(lastTeams()).toBeNull();
  });

  it('grava os times na ordem e mantém só o último', () => {
    saveDraw(db, sessionId, 'random', [
      [ids[0], ids[1]],
      [ids[2], ids[3]],
    ]);
    saveDraw(db, sessionId, 'manual', [[ids[3]], [ids[2]], [ids[1], ids[0]]]);

    expect(lastTeams()).toEqual([['Duda'], ['Carla'], ['Bruno', 'Ana']]);
    expect(db.select().from(teamDraws).all()).toHaveLength(1);
    expect(lastDrawQuery(db, sessionId).get()?.mode).toBe('manual');
  });

  it('remover um jogador o tira do time e mantém o resto do sorteio (RF-01.7)', () => {
    saveDraw(db, sessionId, 'random', [
      [ids[0], ids[1]],
      [ids[2], ids[3]],
    ]);
    removePlayer(db, sessionId, ids[1]);
    expect(lastTeams()).toEqual([['Ana'], ['Carla', 'Duda']]);
  });

  it('time que fica vazio continua aparecendo', () => {
    saveDraw(db, sessionId, 'manual', [[ids[0]], [ids[1], ids[2], ids[3]]]);
    removePlayer(db, sessionId, ids[0]);
    expect(lastTeams()).toEqual([[], ['Bruno', 'Carla', 'Duda']]);
  });

  it('excluir a sessão apaga sorteio e configuração', () => {
    saveDrawSettings(db, sessionId, DEFAULT_DRAW_SETTINGS);
    saveDraw(db, sessionId, 'random', [[ids[0]], [ids[1]]]);
    archiveSession(db, sessionId);
    deleteArchivedSession(db, sessionId);
    expect(db.select().from(teamDraws).all()).toHaveLength(0);
    expect(db.select().from(players).all()).toHaveLength(0);
    expect(getDrawSettings(db, sessionId)).toEqual(DEFAULT_DRAW_SETTINGS);
  });
});
