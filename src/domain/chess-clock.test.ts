import {
  checkChessFlag,
  chessRemaining,
  createChessClock,
  formatChessTime,
  pauseChessClock,
  pressChessSide,
  resumeChessClock,
} from './chess-clock';

const blitz = { baseSeconds: 180, incrementSeconds: 2 };

describe('relógio de xadrez (RF-04.10, RF-04.12, RF-04.13)', () => {
  it('o primeiro toque começa o tempo do outro lado', () => {
    let clock = createChessClock(blitz);
    expect(clock.remainingMs).toEqual([180_000, 180_000]);
    clock = pressChessSide(clock, 0, 1_000);
    expect(clock.current).toBe(1);
    expect(chessRemaining(clock, 1, 11_000)).toBe(170_000);
    expect(chessRemaining(clock, 0, 11_000)).toBe(180_000);
    expect(clock.moves).toEqual([0, 0]);
  });

  it('cada lance soma o incremento e passa a vez; o lado de fora não faz nada', () => {
    let clock = pressChessSide(createChessClock(blitz), 0, 0);
    expect(pressChessSide(clock, 0, 5_000)).toBe(clock);
    clock = pressChessSide(clock, 1, 10_000);
    expect(clock.current).toBe(0);
    expect(clock.remainingMs[1]).toBe(172_000);
    expect(clock.moves).toEqual([0, 1]);
    clock = pressChessSide(clock, 0, 15_000);
    expect(clock.remainingMs[0]).toBe(177_000);
    expect(clock.current).toBe(1);
  });

  it('pausa e retoma sem perder tempo; pausado, o toque não faz nada', () => {
    let clock = pressChessSide(createChessClock(blitz), 0, 0);
    clock = pauseChessClock(clock, 10_000);
    expect(chessRemaining(clock, 1, 50_000)).toBe(170_000);
    expect(pressChessSide(clock, 1, 50_000)).toBe(clock);
    clock = resumeChessClock(clock, 50_000);
    expect(chessRemaining(clock, 1, 51_000)).toBe(169_000);
  });

  it('para o relógio e marca o lado quando o tempo acaba, avisando uma vez', () => {
    let clock = pressChessSide(createChessClock({ baseSeconds: 60, incrementSeconds: 0 }), 1, 0);
    expect(checkChessFlag(clock, 59_000).flagged).toBe(false);
    const result = checkChessFlag(clock, 61_000);
    expect(result.flagged).toBe(true);
    clock = result.clock;
    expect(clock.flagged).toBe(0);
    expect(clock.runningSince).toBeNull();
    expect(chessRemaining(clock, 0, 70_000)).toBe(0);
    expect(checkChessFlag(clock, 70_000).flagged).toBe(false);
    expect(pressChessSide(clock, 0, 70_000)).toBe(clock);
    expect(resumeChessClock(clock, 70_000)).toBe(clock);
  });

  it('mostra décimos abaixo de 10 s', () => {
    expect(formatChessTime(180_000)).toBe('3:00');
    expect(formatChessTime(10_000)).toBe('0:10');
    expect(formatChessTime(9_470)).toBe('0:09.4');
    expect(formatChessTime(0)).toBe('0:00.0');
  });
});
