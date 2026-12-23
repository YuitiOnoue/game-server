import {
  adjustFodinha,
  betSum,
  canOfferFodinha,
  closeRound,
  changeFodinhaMode,
  fodinhaMode,
  createFodinha,
  deferFodinhaGuest,
  fodinhaFinalLives,
  fodinhaRows,
  fodinhaUndoLabel,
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
    const state = createFodinha(5, 'manual');
    expect(state.round).toBe(1);
    expect(fodinhaRows(state, [ana, bia])).toEqual([
      { playerId: 1, name: 'Ana', lives: 5, bet: 0 },
      { playerId: 2, name: 'Bia', lives: 5, bet: 0 },
    ]);
  });

  it('mantém o convidado fora das apostas, da apuração e do histórico (RF-14.4)', () => {
    const state = deferFodinhaGuest(createFodinha(5), caio.id);
    expect(adjustFodinha(state, caio.id, 'bet', 1)).toBe(state);
    const players = [ana, bia, caio];
    const next = closeRound(state, players, { 1: 0, 2: 0 });
    expect(next.rounds[0].results.map((r) => r.playerId)).toEqual([1, 2]);
    expect(fodinhaFinalLives(next, players)?.map((r) => r.playerId)).toEqual([1, 2]);
    expect(fodinhaFinalLives(next, [caio])).toBeNull();
  });

  it('limita as vidas iniciais entre 1 e 99', () => {
    expect(createFodinha(0, 'manual').initialLives).toBe(1);
    expect(createFodinha(150, 'manual').initialLives).toBe(99);
  });

  it('vidas podem ficar negativas, aposta não (FOD-02.2, FOD-02.3)', () => {
    let state = createFodinha(1, 'manual');
    state = adjustFodinha(state, 1, 'lives', -1);
    state = adjustFodinha(state, 1, 'lives', -1);
    state = adjustFodinha(state, 1, 'bet', -1);
    expect(fodinhaRows(state, [ana])[0]).toMatchObject({ lives: -1, bet: 0 });
  });

  it('soma as apostas de quem está na tela (FOD-02.4)', () => {
    let state = createFodinha(5, 'manual');
    state = adjustFodinha(state, 1, 'bet', 2);
    state = adjustFodinha(state, 2, 'bet', 3);
    expect(betSum(state, [ana, bia])).toBe(5);
    // Quem saiu da sessão não conta.
    expect(betSum(state, [ana])).toBe(2);
  });

  it('fecha a rodada: guarda aposta e variação de vidas, zera apostas (FOD-03)', () => {
    let state = createFodinha(5, 'manual');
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
    let state = createFodinha(4, 'manual');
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
    expect(fodinhaFinalLives(createFodinha(3, 'manual'), [ana, bia])).toBeNull();
  });

  it('ordena pelas vidas, empatados na ordem da sessão', () => {
    let state = createFodinha(3, 'manual');
    state = adjustFodinha(state, ana.id, 'lives', -1);
    state = adjustFodinha(state, caio.id, 'lives', 1);
    expect(fodinhaFinalLives(state, [ana, bia, caio])).toEqual([
      { playerId: 3, name: 'Caio', lives: 4 },
      { playerId: 2, name: 'Bia', lives: 3 },
      { playerId: 1, name: 'Ana', lives: 2 },
    ]);
  });
});

describe('apuração automática (FOD-03)', () => {
  it('desconta a diferença, inclui ajustes manuais e registra rounds feitos', () => {
    let state = createFodinha(5);
    state = adjustFodinha(state, ana.id, 'bet', 3);
    state = adjustFodinha(state, ana.id, 'lives', -1);
    state = adjustFodinha(state, bia.id, 'bet', 1);
    state = closeRound(state, [ana, bia, caio], { 1: 1, 2: 3, 3: 0 });
    expect(state.rounds[0].results).toEqual([
      { playerId: 1, name: 'Ana', bet: 3, roundsMade: 1, livesDelta: -3 },
      { playerId: 2, name: 'Bia', bet: 1, roundsMade: 3, livesDelta: -2 },
      { playerId: 3, name: 'Caio', bet: 0, roundsMade: 0, livesDelta: 0 },
    ]);
    expect(fodinhaRows(state, [ana, bia, caio]).map((r) => [r.lives, r.bet])).toEqual([
      [2, 0],
      [3, 0],
      [5, 0],
    ]);
  });

  it('não fecha com resultado ausente ou inválido', () => {
    const state = createFodinha(5);
    expect(closeRound(state, [ana, bia], { 1: 0 })).toBe(state);
    expect(closeRound(state, [ana], { 1: -1 })).toBe(state);
    expect(closeRound(state, [ana], { 1: 1.5 })).toBe(state);
    expect(closeRound(state, [ana], { 1: 100 })).toBe(state);
  });

  it('preserva partidas antigas e permite mudar o modo', () => {
    const { mode, ...legacy } = createFodinha(5);
    expect(mode).toBe('automatic');
    expect(fodinhaMode(legacy)).toBe('manual');
    expect(closeRound(legacy, [ana]).round).toBe(2);
    expect(fodinhaMode(changeFodinhaMode(legacy, 'automatic'))).toBe('automatic');
  });
});

describe('o que o "Desfazer" vai desfazer (FOD-05.2)', () => {
  const start = createFodinha(5);
  const players = [ana, bia];

  it('diz o jogador e o que mudou', () => {
    expect(fodinhaUndoLabel(null, start, players)).toBe('Desfazer');
    expect(fodinhaUndoLabel(start, adjustFodinha(start, bia.id, 'lives', -1), players)).toBe(
      'Desfazer ajuste nas vidas de Bia',
    );
    expect(fodinhaUndoLabel(start, adjustFodinha(start, ana.id, 'bet', 1), players)).toBe(
      'Desfazer ajuste na aposta de Ana',
    );
  });

  it('diz quando é a rodada fechada, mesmo com vidas alteradas', () => {
    const closed = closeRound(start, players, { 1: 2, 2: 0 });
    expect(fodinhaUndoLabel(start, closed, players)).toBe('Desfazer fim da rodada');
  });

  it('não quebra se o jogador do ajuste saiu', () => {
    const next = adjustFodinha(start, bia.id, 'bet', 1);
    expect(fodinhaUndoLabel(start, next, [ana])).toBe('Desfazer última jogada');
  });
});
