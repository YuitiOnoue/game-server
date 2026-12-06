/**
 * @jest-environment node
 */
import { fodinhaRows } from '../../domain/fodinha';
import {
  adjustFodinhaValue,
  closeFodinhaRound,
  endFodinha,
  fodinhaGameQuery,
  startFodinha,
  undoFodinha,
} from '../fodinha-repository';
import {
  addPlayer,
  archiveSession,
  createSession,
  deleteArchivedSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia']);
});

function rows() {
  const game = fodinhaGameQuery(db, sessionId).get()!;
  return fodinhaRows(game.state, sessionPlayersQuery(db, sessionId).all());
}

function idOf(name: string) {
  return sessionPlayersQuery(db, sessionId)
    .all()
    .find((p) => p.name === name)!.id;
}

describe('fodinha-repository', () => {
  it('começa sem jogo e cria com as vidas iniciais (FOD-01.2)', () => {
    expect(fodinhaGameQuery(db, sessionId).get()).toBeUndefined();
    startFodinha(db, sessionId, 3);
    expect(rows().map((r) => [r.name, r.lives, r.bet])).toEqual([
      ['Ana', 3, 0],
      ['Bia', 3, 0],
    ]);
  });

  it('começar de novo não apaga o jogo em andamento', () => {
    startFodinha(db, sessionId, 3);
    adjustFodinhaValue(db, sessionId, idOf('Ana'), 'lives', -1);
    startFodinha(db, sessionId, 7);
    expect(rows()[0].lives).toBe(2);
  });

  it('ajusta, fecha a rodada e desfaz um nível (FOD-02, FOD-03, FOD-05)', () => {
    startFodinha(db, sessionId, 5);
    adjustFodinhaValue(db, sessionId, idOf('Bia'), 'bet', 2);
    adjustFodinhaValue(db, sessionId, idOf('Bia'), 'lives', -2);
    closeFodinhaRound(db, sessionId);

    let game = fodinhaGameQuery(db, sessionId).get()!;
    expect(game.state.round).toBe(2);
    expect(game.state.rounds[0].results[1]).toMatchObject({ name: 'Bia', bet: 2, livesDelta: -2 });
    expect(rows()[1]).toMatchObject({ lives: 3, bet: 0 });

    undoFodinha(db, sessionId);
    game = fodinhaGameQuery(db, sessionId).get()!;
    expect(game.state.round).toBe(1);
    expect(game.state.rounds).toEqual([]);
    expect(rows()[1]).toMatchObject({ lives: 3, bet: 2 });

    // Só um nível: o segundo desfazer não faz nada.
    undoFodinha(db, sessionId);
    expect(rows()[1]).toMatchObject({ lives: 3, bet: 2 });
  });

  it('segue os jogadores da sessão (FOD-06.3)', () => {
    startFodinha(db, sessionId, 4);
    addPlayer(db, sessionId, 'Caio');
    expect(rows()[2]).toMatchObject({ name: 'Caio', lives: 4, bet: 0 });
    adjustFodinhaValue(db, sessionId, idOf('Bia'), 'bet', 1);
    closeFodinhaRound(db, sessionId);
    removePlayer(db, sessionId, idOf('Bia'));
    expect(rows().map((r) => r.name)).toEqual(['Ana', 'Caio']);
    const game = fodinhaGameQuery(db, sessionId).get()!;
    expect(game.state.rounds[0].results.map((r) => r.name)).toEqual(['Ana', 'Bia', 'Caio']);
  });

  it('encerrar tira o jogo da sessão (FOD-06.2)', () => {
    startFodinha(db, sessionId, 5);
    endFodinha(db, sessionId);
    expect(fodinhaGameQuery(db, sessionId).get()).toBeUndefined();
  });

  it('some junto com a sessão excluída', () => {
    startFodinha(db, sessionId, 5);
    archiveSession(db, sessionId);
    expect(deleteArchivedSession(db, sessionId)).toBe(true);
    expect(fodinhaGameQuery(db, sessionId).get()).toBeUndefined();
  });
});
