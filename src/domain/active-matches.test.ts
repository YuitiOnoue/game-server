import { activeMatchLabel, continueLabel, findSameGame, sameGame } from './active-matches';

describe('várias partidas, uma por jogo (RF-01.3)', () => {
  it('compara o jogo pelo nome, como no ranking', () => {
    expect(sameGame('Truco', ' truco ')).toBe(true);
    expect(sameGame('Uno', 'Truco')).toBe(false);
    expect(sameGame(null, '')).toBe(true);
    expect(sameGame(null, 'Truco')).toBe(false);
  });

  it('acha a partida em andamento do mesmo jogo', () => {
    const active = [
      { id: 1, gameName: 'Truco' },
      { id: 2, gameName: null },
    ];
    expect(findSameGame(active, 'TRUCO')?.id).toBe(1);
    expect(findSameGame(active, '')?.id).toBe(2);
    expect(findSameGame(active, 'Uno')).toBeUndefined();
  });

  it('mostra o nome do jogo no botão de continuar', () => {
    expect(continueLabel('Truco')).toBe('Continuar Truco');
    expect(continueLabel(null)).toBe('Continuar partida');
    expect(continueLabel('  ')).toBe('Continuar partida');
    expect(activeMatchLabel('Uno')).toBe('Uno');
    expect(activeMatchLabel(null)).toBe('Partida livre');
  });
});
