import { GAME_GUIDES, gameSummary, guidedGameOf, isGuidedGame } from './game-guides';
import { CUSTOM, FODINHA, gameOptions, IMPOSTOR } from './preset';

describe('resumo dos jogos (RF-14.17)', () => {
  it('todo jogo pronto da Partida online tem resumo, com o mesmo nome do seletor', () => {
    const options = gameOptions('online', [], new Set(), 10, false);
    const names = options.map(({ value }) => {
      const game = guidedGameOf(value);
      return game && GAME_GUIDES[game].name;
    });
    expect(names).toEqual(options.map(({ label }) => label));
    // O Local secreto é um preset do Impostor (LOC-09).
    expect([...names, 'Local secreto'].sort()).toEqual(
      Object.values(GAME_GUIDES)
        .map(({ name }) => name)
        .sort(),
    );
  });

  it('presets, Partida livre e jogos sem versão online ficam de fora', () => {
    expect([CUSTOM, FODINHA, 7].map(guidedGameOf)).toEqual([null, null, null]);
    expect(guidedGameOf(IMPOSTOR)).toBe('impostor');
    expect([undefined, 3, 'toString', 'truco'].some(isGuidedGame)).toBe(false);
  });

  it('com um celular só, o texto não fala do celular de cada um', () => {
    expect(gameSummary('stop')).toContain('no próprio celular');
    expect(gameSummary('stop', true)).toContain('no papel');
  });
});
