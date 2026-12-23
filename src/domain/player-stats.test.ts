import {
  formatStats,
  playedExternal,
  playedFodinha,
  statsByProfile,
  type PlayedGame,
} from './player-stats';

const profileOf = new Map([
  [1, 10],
  [2, 20],
  [3, 30],
  // Quem saiu e voltou tem dois jogadores no mesmo perfil.
  [4, 10],
]);
const game = (over: Partial<PlayedGame> = {}): PlayedGame => ({
  game: 'Truco',
  participants: [1, 2],
  leaders: [1],
  draw: false,
  ...over,
});

describe('estatísticas por jogador (RF-18.6)', () => {
  it('soma partidas, vitórias e empates no total e por jogo', () => {
    const stats = statsByProfile(
      [game(), game({ game: 'truco ', leaders: [1, 2], draw: true }), game({ game: 'Uno' })],
      profileOf,
    );
    expect(stats.get(10)).toEqual({
      played: 3,
      wins: 2,
      draws: 1,
      games: [
        { key: 'truco', game: 'truco ', played: 2, wins: 1, draws: 1 },
        { key: 'uno', game: 'Uno', played: 1, wins: 1, draws: 0 },
      ],
    });
    expect(stats.get(20)).toMatchObject({ played: 3, wins: 0, draws: 1 });
  });

  it('quem saiu e voltou na mesma partida conta uma vez', () => {
    const stats = statsByProfile([game({ participants: [1, 2, 4], leaders: [4] })], profileOf);
    expect(stats.get(10)).toMatchObject({ played: 1, wins: 1 });
  });

  it('partida de uma pessoa só e jogador sem perfil não contam', () => {
    const stats = statsByProfile(
      [game({ participants: [1] }), game({ participants: [2, 99], leaders: [99] })],
      profileOf,
    );
    expect(stats.has(10)).toBe(false);
    expect(stats.get(20)).toMatchObject({ played: 1, wins: 0 });
    expect(stats.size).toBe(1);
  });

  it('jogo fora do app: vence o time; empate vale para todos', () => {
    const teams = [
      [
        { playerId: 1, name: 'Ana' },
        { playerId: 2, name: 'Bia' },
      ],
      [{ playerId: 3, name: 'Caio' }],
    ];
    expect(playedExternal({ gameName: null, winnerTeam: 0, teams })).toMatchObject({
      game: 'Jogo fora do app',
      leaders: [1, 2],
      draw: false,
    });
    expect(playedExternal({ gameName: 'Vôlei', winnerTeam: null, teams })).toMatchObject({
      leaders: [1, 2, 3],
      draw: true,
    });
  });

  it('Fodinha: mais vidas vence, empate na frente é empate, interrompida não conta', () => {
    const lives = [
      { playerId: 1, name: 'Ana', lives: 2 },
      { playerId: 2, name: 'Bia', lives: 2 },
      { playerId: 3, name: 'Caio', lives: 0 },
    ];
    expect(playedFodinha({ lives, stopped: false })).toMatchObject({ leaders: [1, 2], draw: true });
    expect(playedFodinha({ lives: lives.slice(1), stopped: false })).toMatchObject({
      leaders: [2],
      draw: false,
    });
    expect(playedFodinha({ lives, stopped: true })).toBeNull();
  });

  it('escreve o resumo com singular, plural e sem empate zerado', () => {
    expect(formatStats({ played: 1, wins: 1, draws: 0 })).toBe('1 partida · 1 vitória');
    expect(formatStats({ played: 5, wins: 0, draws: 2 })).toBe(
      '5 partidas · 0 vitórias · 2 empates',
    );
  });
});
