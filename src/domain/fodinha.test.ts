import {
  adjustFodinha,
  betSum,
  canOfferFodinha,
  closeRound,
  createFodinha,
  fodinhaFinalLives,
  fodinhaRows,
  formatLivesDelta,
} from './fodinha';

const ana = { id: 1, name: 'Ana' };
const bia = { id: 2, name: 'Bia' };
const caio = { id: 3, name: 'Caio' };

describe('Fodinha', () => {
  it('é oferecida a partir de 2 jogadores (FOD-01.1)', () => {
    expect(canOfferFodinha(1)).toBe(false);
    expect(canOfferFodinha(2)).toBe(true);
  });

  it('começa com as vidas iniciais, aposta 0 e rodada 1 (FOD-01.2, FOD-02)', () => {
    const state = createFodinha(5);
    expect(state.round).toBe(1);
    expect(fodinhaRows(state, [ana, bia])).toEqual([
      { playerId: 1, name: 'Ana', lives: 5, bet: 0 },
      { playerId: 2, name: 'Bia', lives: 5, bet: 0 },
    ]);
  });

  it('limita as vidas iniciais entre 1 e 99', () => {
    expect(createFodinha(0).initialLives).toBe(1);
    expect(createFodinha(150).initialLives).toBe(99);
  });

  it('vidas podem ficar negativas, aposta não (FOD-02.2, FOD-02.3)', () => {
    let state = createFodinha(1);
    state = adjustFodinha(state, 1, 'lives', -1);
    state = adjustFodinha(state, 1, 'lives', -1);
    state = adjustFodinha(state, 1, 'bet', -1);
    expect(fodinhaRows(state, [ana])[0]).toMatchObject({ lives: -1, bet: 0 });
  });

  it('soma as apostas de quem está na tela (FOD-02.4)', () => {
    let state = createFodinha(5);
    state = adjustFodinha(state, 1, 'bet', 2);
    state = adjustFodinha(state, 2, 'bet', 3);
    expect(betSum(state, [ana, bia])).toBe(5);
    // Quem saiu da sessão não conta.
    expect(betSum(state, [ana])).toBe(2);
  });

  it('fecha a rodada: guarda aposta e variação de vidas, zera apostas (FOD-03)', () => {
    let state = createFodinha(5);
    state = adjustFodinha(state, 1, 'bet', 2);
    state = adjustFodinha(state, 2, 'bet', 5);
    state = adjustFodinha(state, 2, 'lives', -2);
    state = closeRound(state, [ana, bia]);

    expect(state.round).toBe(2);
    expect(state.rounds).toEqual([
      {
        number: 1,
        results: [
          { playerId: 1, name: 'Ana', bet: 2, livesDelta: 0 },
          { playerId: 2, name: 'Bia', bet: 5, livesDelta: -2 },
        ],
      },
    ]);
    expect(fodinhaRows(state, [ana, bia])).toEqual([
      { playerId: 1, name: 'Ana', lives: 5, bet: 0 },
      { playerId: 2, name: 'Bia', lives: 3, bet: 0 },
    ]);

    // A variação da rodada seguinte conta a partir das vidas ao fechar a anterior.
    state = adjustFodinha(state, 2, 'lives', -1);
    state = closeRound(state, [ana, bia]);
    expect(state.rounds[1].results[1]).toMatchObject({ livesDelta: -1 });
    expect(state.rounds[1].number).toBe(2);
  });

  it('quem entra no meio começa com as vidas iniciais (FOD-06.3)', () => {
    let state = createFodinha(4);
    state = adjustFodinha(state, 1, 'lives', -1);
    state = closeRound(state, [ana, bia]);
    expect(fodinhaRows(state, [ana, bia, caio])[2]).toEqual({
      playerId: 3,
      name: 'Caio',
      lives: 4,
      bet: 0,
    });
    state = closeRound(state, [ana, bia, caio]);
    expect(state.rounds[1].results[2]).toEqual({
      playerId: 3,
      name: 'Caio',
      bet: 0,
      livesDelta: 0,
    });
  });

  it('formata a variação de vidas', () => {
    expect(formatLivesDelta(-2)).toBe('−2');
    expect(formatLivesDelta(1)).toBe('+1');
    expect(formatLivesDelta(0)).toBe('0');
  });
});

describe('fodinhaFinalLives (RF-09.4)', () => {
  it('nada jogado: não há o que guardar', () => {
    expect(fodinhaFinalLives(createFodinha(3), [ana, bia])).toBeNull();
  });

  it('ordena pelas vidas, empatados na ordem da sessão', () => {
    let state = createFodinha(3);
    state = adjustFodinha(state, ana.id, 'lives', -1);
    state = adjustFodinha(state, caio.id, 'lives', 1);
    expect(fodinhaFinalLives(state, [ana, bia, caio])).toEqual([
      { playerId: 3, name: 'Caio', lives: 4 },
      { playerId: 2, name: 'Bia', lives: 3 },
      { playerId: 1, name: 'Ana', lives: 2 },
    ]);
  });
});
