import {
  divisionKey,
  drawTeams,
  EMPTY_CONSTRAINTS,
  enumerateTeams,
  isUnevenSplit,
  playersPerTeamOptions,
  resolveTeamCount,
  sanitizeConstraints,
  seededRandom,
  teamCountOptions,
  teamSizes,
  type TeamConstraints,
  type Teams,
} from './teams';

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const teamOf = (teams: Teams, id: number) => teams.findIndex((team) => team.includes(id));
const constraints = (partial: Partial<TeamConstraints>): TeamConstraints => ({
  fixed: {},
  together: [],
  apart: [],
  ...partial,
});

function expectOk(result: ReturnType<typeof drawTeams>): Teams {
  if (!result.ok) throw new Error(`esperava sucesso, veio ${result.error}`);
  return result.teams;
}

describe('opções e tamanhos', () => {
  it('oferece de 2 times até o número de jogadores', () => {
    expect(teamCountOptions(1)).toEqual([]);
    expect(teamCountOptions(4)).toEqual([2, 3, 4]);
  });

  it('oferece jogadores por time que gerem pelo menos 2 times', () => {
    expect(playersPerTeamOptions(5)).toEqual([1, 2]);
    expect(playersPerTeamOptions(1)).toEqual([]);
  });

  it('converte jogadores por time em número de times', () => {
    expect(resolveTeamCount(8, { by: 'playersPerTeam', value: 2 })).toBe(4);
    expect(resolveTeamCount(7, { by: 'playersPerTeam', value: 3 })).toBe(2);
    expect(resolveTeamCount(7, { by: 'teamCount', value: 3 })).toBe(3);
  });

  it('calcula tamanhos equilibrados e detecta divisão desigual', () => {
    expect(teamSizes(7, 2)).toEqual([4, 3]);
    expect(teamSizes(10, 3)).toEqual([4, 3, 3]);
    expect(isUnevenSplit([[1, 2], [3]])).toBe(true);
    expect(
      isUnevenSplit([
        [1, 2],
        [3, 4],
      ]),
    ).toBe(false);
  });
});

describe('drawTeams sem restrições', () => {
  it('usa todos os jogadores uma única vez, com times equilibrados', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const teams = expectOk(drawTeams(ids(7), 3, undefined, seededRandom(seed)));
      expect(teams.flat().sort((a, b) => a - b)).toEqual(ids(7));
      expect(teams.map((t) => t.length).sort()).toEqual([2, 2, 3]);
    }
  });

  it('é aleatório: sementes diferentes geram times diferentes', () => {
    const results = new Set(
      Array.from({ length: 20 }, (_, seed) =>
        JSON.stringify(expectOk(drawTeams(ids(6), 2, undefined, seededRandom(seed + 1)))),
      ),
    );
    expect(results.size).toBeGreaterThan(1);
  });

  it('recusa menos jogadores que times', () => {
    expect(drawTeams(ids(2), 3)).toEqual({ ok: false, error: 'notEnoughPlayers' });
    expect(drawTeams(ids(3), 1)).toEqual({ ok: false, error: 'notEnoughPlayers' });
  });
});

describe('drawTeams com restrições (RF-02.5)', () => {
  it('respeita jogador fixo', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const teams = expectOk(
        drawTeams(ids(6), 2, constraints({ fixed: { 1: 1, 2: 0 } }), seededRandom(seed)),
      );
      expect(teamOf(teams, 1)).toBe(1);
      expect(teamOf(teams, 2)).toBe(0);
    }
  });

  it('respeita sempre juntos e sempre separados', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const teams = expectOk(
        drawTeams(
          ids(8),
          2,
          constraints({ together: [[1, 2]], apart: [[3, 4]] }),
          seededRandom(seed),
        ),
      );
      expect(teamOf(teams, 1)).toBe(teamOf(teams, 2));
      expect(teamOf(teams, 3)).not.toBe(teamOf(teams, 4));
      expect(teams.map((t) => t.length)).toEqual([4, 4]);
    }
  });

  it('combina grupo junto com membro fixo', () => {
    const teams = expectOk(
      drawTeams(ids(6), 3, constraints({ fixed: { 1: 2 }, together: [[1, 5]] }), seededRandom(3)),
    );
    expect(teamOf(teams, 5)).toBe(2);
  });

  it('separa grupo de 3 rivais em 3 times', () => {
    const teams = expectOk(
      drawTeams(ids(6), 3, constraints({ apart: [[1, 2, 3]] }), seededRandom(9)),
    );
    expect(new Set([1, 2, 3].map((id) => teamOf(teams, id))).size).toBe(3);
  });

  it('avisa restrições impossíveis', () => {
    expect(drawTeams(ids(4), 2, constraints({ apart: [[1, 2, 3]] })).ok).toBe(false);
    expect(drawTeams(ids(4), 2, constraints({ apart: [[1, 2, 3]] }))).toEqual({
      ok: false,
      error: 'tooManyApart',
    });
    expect(drawTeams(ids(4), 2, constraints({ together: [[1, 2, 3]] }))).toEqual({
      ok: false,
      error: 'groupTooLarge',
    });
    expect(
      drawTeams(ids(4), 2, constraints({ together: [[1, 2]], fixed: { 1: 0, 2: 1 } })),
    ).toEqual({ ok: false, error: 'conflictingFixed' });
    expect(drawTeams(ids(4), 2, constraints({ together: [[1, 2]], apart: [[1, 2]] }))).toEqual({
      ok: false,
      error: 'apartInsideTogether',
    });
    expect(drawTeams(ids(4), 2, constraints({ fixed: { 1: 5 } }))).toEqual({
      ok: false,
      error: 'fixedOutOfRange',
    });
  });

  it('detecta impossibilidade que só aparece na combinação', () => {
    // 4 jogadores em 2 times de 2: 1 e 2 fixos no time 0, e 3 junto com 1.
    expect(
      drawTeams(ids(4), 2, constraints({ fixed: { 1: 0, 2: 0 }, together: [[1, 3]] })),
    ).toEqual({ ok: false, error: 'impossible' });
  });

  it('funciona com dezenas de jogadores e várias restrições', () => {
    const teams = expectOk(
      drawTeams(
        ids(40),
        4,
        constraints({
          fixed: { 1: 0, 2: 1, 3: 2, 4: 3 },
          together: [
            [5, 6],
            [7, 8, 9],
          ],
          apart: [
            [10, 11, 12, 13],
            [5, 7],
          ],
        }),
        seededRandom(42),
      ),
    );
    expect(teams.map((t) => t.length)).toEqual([10, 10, 10, 10]);
    expect(teamOf(teams, 5)).toBe(teamOf(teams, 6));
    expect(teamOf(teams, 5)).not.toBe(teamOf(teams, 7));
  });
});

describe('sanitizeConstraints', () => {
  it('remove jogadores que saíram da sessão e grupos com menos de 2', () => {
    const result = sanitizeConstraints(
      constraints({ fixed: { 1: 0, 9: 1 }, together: [[1, 9]], apart: [[1, 2, 9]] }),
      [1, 2, 3],
    );
    expect(result).toEqual({ fixed: { 1: 0 }, together: [], apart: [[1, 2]] });
  });

  it('remove fixos em times que deixaram de existir', () => {
    expect(sanitizeConstraints(constraints({ fixed: { 1: 0, 2: 3 } }), [1, 2], 2).fixed).toEqual({
      1: 0,
    });
  });
});

describe('drawTeams com todos fixos (RF-02.2)', () => {
  it('monta os times como foram fixados, mesmo desiguais', () => {
    const fixed = { 1: 0, 2: 0, 3: 0, 4: 1 };
    expect(drawTeams([1, 2, 3, 4], 2, { ...EMPTY_CONSTRAINTS, fixed })).toEqual({
      ok: true,
      teams: [[1, 2, 3], [4]],
    });
  });

  it('não deixa time vazio', () => {
    const fixed = { 1: 0, 2: 0 };
    expect(drawTeams([1, 2], 2, { ...EMPTY_CONSTRAINTS, fixed })).toEqual({
      ok: false,
      error: 'notEnoughPlayers',
    });
  });

  it('com um jogador sem time fixo, mantém os times equilibrados', () => {
    const fixed = { 1: 0, 2: 0, 3: 0 };
    expect(drawTeams([1, 2, 3, 4], 2, { ...EMPTY_CONSTRAINTS, fixed })).toEqual({
      ok: false,
      error: 'impossible',
    });
  });
});

describe('enumerateTeams (RF-02.3.4)', () => {
  it('lista cada divisão uma vez, sem contar a troca de times', () => {
    const result = enumerateTeams([1, 2, 3, 4], 2, EMPTY_CONSTRAINTS, 100);
    if (!result.ok || !result.divisions) throw new Error('sem divisões');
    // {1,2}x{3,4}, {1,3}x{2,4}, {1,4}x{2,3}.
    expect(result.divisions.map(divisionKey).sort()).toEqual(['1,2|3,4', '1,3|2,4', '1,4|2,3']);
  });

  it('conta 6 jogadores em 3 times e respeita jogador fixo', () => {
    const free = enumerateTeams([1, 2, 3, 4, 5, 6], 3, EMPTY_CONSTRAINTS, 1000);
    if (!free.ok || !free.divisions) throw new Error('sem divisões');
    expect(free.divisions).toHaveLength(15);
    const fixed = enumerateTeams(
      [1, 2, 3, 4, 5, 6],
      3,
      { ...EMPTY_CONSTRAINTS, fixed: { 1: 2 } },
      1000,
    );
    if (!fixed.ok || !fixed.divisions) throw new Error('sem divisões');
    expect(fixed.divisions).toHaveLength(15);
    expect(fixed.divisions.every((teams) => teams[2].includes(1))).toBe(true);
  });

  it('devolve null acima do limite e repassa erros', () => {
    expect(enumerateTeams([1, 2, 3, 4], 2, EMPTY_CONSTRAINTS, 2)).toEqual({
      ok: true,
      divisions: null,
    });
    expect(
      enumerateTeams([1, 2, 3, 4], 2, { ...EMPTY_CONSTRAINTS, apart: [[1, 2, 3]] }, 100),
    ).toEqual({ ok: false, error: 'tooManyApart' });
  });
});
