/**
 * @jest-environment node
 */
import { seededRandom } from '../../domain/random';
import { nextToSee, rolesDealt, type RolesConfig } from '../../domain/secret-roles';
import { createBackup, parseBackup, restoreBackup } from '../backup';
import {
  deleteRoleList,
  endRoles,
  markRoleSeen,
  markRoleSeenOnline,
  roleGameQuery,
  roleListsQuery,
  saveRoleList,
  showAllRoles,
  startRoles,
} from '../secret-roles-repository';
import { archiveSession, createSession } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;
const config: RolesConfig = { roles: [{ name: 'Lobisomem', count: 1 }], rest: 'Aldeão' };
const state = () => roleGameQuery(db, sessionId).get()!.state;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia', 'Caio']);
});

describe('funções secretas no banco (RF-07)', () => {
  it('distribui, retoma de onde parou, mostra e guarda a configuração', () => {
    expect(startRoles(db, sessionId, { ...config, rest: '' })).toBe('missingRest');
    expect(roleGameQuery(db, sessionId).get()).toBeUndefined();

    expect(startRoles(db, sessionId, config, false, seededRandom(1))).toBeNull();
    const first = state();
    // Toque duplo em "Distribuir" não sorteia de novo.
    startRoles(db, sessionId, config, false, seededRandom(9));
    expect(state()).toEqual(first);

    markRoleSeen(db, sessionId, first.players[0].id);
    markRoleSeen(db, sessionId, first.players[0].id);
    expect(nextToSee(state())?.name).toBe('Bia');
    showAllRoles(db, sessionId);
    expect(state().revealed).toBe(false);
    for (const { id } of first.players.slice(1)) markRoleSeen(db, sessionId, id);
    showAllRoles(db, sessionId);
    expect(state().revealed).toBe(true);

    endRoles(db, sessionId);
    expect(rolesDealt(state())).toBe(false);
    expect(state().config).toEqual(config);
  });

  it('o aviso do aparelho só vale na própria distribuição (RF-07.8)', () => {
    startRoles(db, sessionId, config, false, seededRandom(1));
    const { deal, players } = state();
    markRoleSeenOnline(db, sessionId, players[2].id, deal!);
    expect(state()).toMatchObject({ seen: 1, seenIds: [players[2].id] });

    endRoles(db, sessionId);
    startRoles(db, sessionId, config, false, seededRandom(2));
    expect(state().deal).toBe(deal! + 1);
    markRoleSeenOnline(db, sessionId, players[2].id, deal!);
    expect(state().seen).toBe(0);
  });

  it('não grava em sessão encerrada (RF-01.5)', () => {
    archiveSession(db, sessionId);
    expect(() => startRoles(db, sessionId, config)).toThrow();
  });

  it('salva, atualiza pelo nome e exclui listas (RF-07.4)', () => {
    const id = saveRoleList(db, ' Lobisomem ', config);
    const other = { roles: [{ name: 'Vidente', count: 2 }], rest: 'Aldeão' };
    expect(saveRoleList(db, 'lobisomem', other)).toBe(id);
    expect(roleListsQuery(db).all()).toEqual([{ id, name: 'lobisomem', config: other }]);
    deleteRoleList(db, id);
    expect(roleListsQuery(db).all()).toEqual([]);
  });

  it('vai na cópia de segurança, que recusa uma distribuição quebrada (RF-15.9)', () => {
    saveRoleList(db, 'Lobisomem', config);
    startRoles(db, sessionId, config, true, seededRandom(1));
    expect(state().oneDevice).toBe(true);
    const file = createBackup(db, null);
    const restored = createTestDatabase();
    restoreBackup(restored, parseBackup(JSON.stringify(file)));
    expect(roleGameQuery(restored, sessionId).get()?.state).toEqual(state());
    expect(roleListsQuery(restored).all()).toHaveLength(1);

    file.tabelas.role_games[0].state = { ...state(), seen: 9 };
    expect(() => restoreBackup(restored, parseBackup(JSON.stringify(file)))).toThrow(/danificado/);
    file.tabelas.role_games[0].state = { ...state(), seen: 2, seenIds: [1, 1] };
    expect(() => restoreBackup(restored, parseBackup(JSON.stringify(file)))).toThrow(/danificado/);
    // Cópia de um app anterior, sem a lista de quem viu.
    const { seenIds: _seenIds, deal: _deal, ...old } = state();
    file.tabelas.role_games[0].state = { ...old, seen: 1 };
    expect(() =>
      restoreBackup(createTestDatabase(), parseBackup(JSON.stringify(file))),
    ).not.toThrow();
  });
});
