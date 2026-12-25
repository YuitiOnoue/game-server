import { formatSessionCount, sortProfiles, suggestProfiles, validateProfileName } from './profiles';

const profiles = [
  { id: 1, name: 'Ana', sessionCount: 1, lastSessionAt: 300 },
  { id: 2, name: 'Érica', sessionCount: 4, lastSessionAt: 200 },
  { id: 3, name: 'Bruno', sessionCount: 4, lastSessionAt: 200 },
  { id: 4, name: 'Carla', sessionCount: 0, lastSessionAt: null },
];
const names = (list: { name: string }[]) => list.map((p) => p.name);

describe('perfis de jogador (RF-18)', () => {
  it('ordena por sessões e, no empate, pelo nome', () => {
    expect(names(sortProfiles(profiles))).toEqual(['Bruno', 'Érica', 'Ana', 'Carla']);
  });

  it('sugere só quem ainda não está na lista, pelo nome ou pelo perfil (RF-18.3)', () => {
    const present = { names: ['ERICA'], profileIds: [4] };
    expect(names(suggestProfiles(profiles, present, ''))).toEqual(['Ana', 'Bruno']);
  });

  it('sugere primeiro quem jogou há menos tempo; no empate, quem jogou mais (RF-18.3)', () => {
    const dani = { id: 5, name: 'Dani', sessionCount: 5, lastSessionAt: 200 };
    expect(names(suggestProfiles([...profiles, dani], { names: [] }, ''))).toEqual([
      'Ana',
      'Dani',
      'Bruno',
      'Érica',
      'Carla',
    ]);
  });

  it('filtra pelo que foi digitado, sem diferenciar maiúsculas e acentos', () => {
    expect(names(suggestProfiles(profiles, { names: [] }, 'eri'))).toEqual(['Érica']);
    expect(suggestProfiles(profiles, { names: [] }, 'zeca')).toEqual([]);
  });

  it('limita a quantidade de sugestões', () => {
    const many = Array.from({ length: 30 }, (_, id) => ({
      id,
      name: `P${id}`,
      sessionCount: 1,
      lastSessionAt: id,
    }));
    expect(suggestProfiles(many, { names: [] }, '')).toHaveLength(10);
    expect(suggestProfiles(many, { names: [] }, '')[0].name).toBe('P29');
  });

  it('valida o nome do perfil (RF-18.5)', () => {
    expect(validateProfileName(' ', [])).toBe('empty');
    expect(validateProfileName('ana', ['Ana'])).toBe('duplicate');
    expect(validateProfileName('Ana Paula', ['Ana'])).toBeNull();
  });

  it('conta as sessões', () => {
    expect([formatSessionCount(1), formatSessionCount(3)]).toEqual(['1 sessão', '3 sessões']);
  });
});
