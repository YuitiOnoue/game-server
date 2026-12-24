import { seededRandom } from './random';
import {
  clearRoles,
  dealRoles,
  markSeen,
  nextToSee,
  pendingRoles,
  restCount,
  revealRoles,
  validateRoles,
  type RolesConfig,
} from './secret-roles';

const players = ['Ana', 'Bia', 'Caio', 'Duda', 'Edu'].map((name, i) => ({ id: i + 1, name }));
const config: RolesConfig = {
  roles: [
    { name: 'Lobisomem', count: 2 },
    { name: ' Vidente ', count: 1 },
  ],
  rest: 'Aldeão',
};

describe('funções secretas (RF-07)', () => {
  it('distribui as quantidades pedidas e completa com a função do resto', () => {
    const { players: dealt, config: saved } = dealRoles(config, players, seededRandom(1));
    expect(dealt.map(({ id }) => id)).toEqual([1, 2, 3, 4, 5]);
    expect(dealt.map(({ role }) => role).sort()).toEqual([
      'Aldeão',
      'Aldeão',
      'Lobisomem',
      'Lobisomem',
      'Vidente',
    ]);
    expect(saved.roles[1].name).toBe('Vidente');
  });

  it('sorteia de verdade: todo jogador pode receber a função única', () => {
    const random = seededRandom(2);
    const seers = new Set(
      Array.from(
        { length: 100 },
        () => dealRoles(config, players, random).players.find((p) => p.role === 'Vidente')?.id,
      ),
    );
    expect(seers.size).toBe(5);
  });

  it('valida nomes e quantidades', () => {
    expect(validateRoles(config, 5)).toBeNull();
    expect(validateRoles(config, 1)).toBe('fewPlayers');
    expect(validateRoles(config, 2)).toBe('tooManyRoles');
    expect(restCount(config, 5)).toBe(2);
    expect(validateRoles({ ...config, rest: ' ' }, 5)).toBe('missingRest');
    expect(validateRoles({ ...config, rest: '' }, 3)).toBeNull();
    expect(validateRoles({ ...config, rest: 'lobisomem' }, 5)).toBe('duplicateRole');
    expect(validateRoles({ roles: [{ name: ' ', count: 1 }], rest: 'x' }, 5)).toBe('emptyRole');
    expect(validateRoles({ roles: [], rest: 'x' }, 5)).toBe('emptyRole');
  });

  it('cada um vê a sua vez, um toque repetido não pula ninguém, e só no fim mostra todas', () => {
    let state = dealRoles(config, players, seededRandom(3));
    expect(revealRoles(state)).toBe(state);
    state = markSeen(state, 1);
    expect(markSeen(state, 1)).toBe(state);
    expect(nextToSee(state)?.name).toBe('Bia');
    for (const { id } of players.slice(1)) state = markSeen(state, id);
    expect(nextToSee(state)).toBeNull();
    expect(revealRoles(state).revealed).toBe(true);
    expect(clearRoles(state)).toMatchObject({ players: [], seen: 0, config: state.config });
  });

  it('na sala, cada um vê fora da ordem e o celular só passa por quem não tem aparelho (RF-07.8)', () => {
    let state = dealRoles(config, players, seededRandom(4));
    state = markSeen(state, 4);
    expect(markSeen(state, 4)).toBe(state);
    expect(markSeen(state, 99)).toBe(state);
    expect(state.seen).toBe(1);
    expect(nextToSee(state, [1, 2, 4])?.name).toBe('Caio');
    state = markSeen(state, 3);
    expect(nextToSee(state, [1, 2, 4, 5])).toBeNull();
    expect(pendingRoles(state).map(({ name }) => name)).toEqual(['Ana', 'Bia', 'Edu']);
    expect(revealRoles(state)).toBe(state);
  });

  it('continua a distribuição salva por um app anterior, sem a lista de quem viu', () => {
    const { seenIds: _seenIds, deal: _deal, ...old } = dealRoles(config, players, seededRandom(5));
    const state = { ...old, seen: 2 };
    expect(pendingRoles(state).map(({ name }) => name)).toEqual(['Caio', 'Duda', 'Edu']);
    expect(markSeen(state, 5)).toMatchObject({ seen: 3, seenIds: [1, 2, 5] });
  });
});
