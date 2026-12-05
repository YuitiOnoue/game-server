import {
  gameLabel,
  normalizeGameName,
  outcomeText,
  registerBlock,
  resultCredits,
  selectableTeams,
  type ExternalResult,
} from './external-result';

const teams = [
  [
    { playerId: 1, name: 'Ana' },
    { playerId: 2, name: 'Bruno' },
  ],
  [
    { playerId: 3, name: 'Carla' },
    { playerId: 4, name: 'Duda' },
  ],
];

describe('resultado de jogo fora do app (RF-02.10)', () => {
  it('nome do jogo é opcional', () => {
    expect(normalizeGameName('  Futebol ')).toBe('Futebol');
    expect(normalizeGameName('   ')).toBeNull();
    expect(gameLabel({ gameName: null })).toBe('Jogo fora do app');
    expect(gameLabel({ gameName: 'Futebol' })).toBe('Futebol');
  });

  it('descreve o resultado', () => {
    expect(outcomeText({ winnerTeam: 1 })).toBe('Time 2 venceu');
    expect(outcomeText({ winnerTeam: null })).toBe('Empate');
  });

  it('só oferece times que ainda têm jogadores', () => {
    expect(selectableTeams([[1], [], [3]])).toEqual([0, 2]);
  });

  it('bloqueia sem sorteio, com resultado já registrado ou com partida em andamento', () => {
    const base = { hasDraw: true, hasActiveMatch: false, hasResult: false };
    expect(registerBlock(base)).toBeNull();
    expect(registerBlock({ ...base, hasDraw: false })).toBe('noDraw');
    expect(registerBlock({ ...base, hasResult: true })).toBe('alreadyRegistered');
    expect(registerBlock({ ...base, hasActiveMatch: true })).toBe('activeMatch');
  });

  it('vitória conta para cada jogador do time vencedor', () => {
    const result: ExternalResult = { gameName: null, winnerTeam: 1, teams };
    expect(resultCredits(result).map((c) => [c.member.name, c.kind])).toEqual([
      ['Carla', 'win'],
      ['Duda', 'win'],
    ]);
  });

  it('empate geral conta como empate para todos', () => {
    const result: ExternalResult = { gameName: null, winnerTeam: null, teams };
    expect(resultCredits(result).map((c) => c.kind)).toEqual(['draw', 'draw', 'draw', 'draw']);
  });
});
