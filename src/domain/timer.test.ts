import {
  clockRemaining,
  createChessClock,
  formatRemaining,
  formatSeconds,
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  nextPlayer,
  normalizeTimerSettings,
  pauseClock,
  startClock,
  stepDuration,
  takeExpired,
} from './timer';

describe('timer (RF-04)', () => {
  it('formata a duração', () => {
    expect(formatSeconds(90)).toBe('1:30');
    expect(formatSeconds(3600)).toBe('60:00');
    expect(formatRemaining(200)).toBe('0:01');
    expect(formatRemaining(0)).toBe('0:00');
  });

  it('muda a duração com passos maiores para tempos longos (RF-04.5)', () => {
    expect(stepDuration(10, -1)).toBe(MIN_TIMER_SECONDS);
    expect(stepDuration(50, 1)).toBe(60);
    expect(stepDuration(60, 1)).toBe(90);
    expect(stepDuration(90, -1)).toBe(60);
    expect(stepDuration(60, -1)).toBe(50);
    expect(stepDuration(600, 1)).toBe(660);
    expect(stepDuration(600, -1)).toBe(570);
    expect(stepDuration(MAX_TIMER_SECONDS, 1)).toBe(MAX_TIMER_SECONDS);
  });

  it('completa a configuração salva', () => {
    expect(normalizeTimerSettings(null)).toEqual({
      mode: 'turn',
      seconds: 60,
      alert: { vibrate: true, sound: true },
    });
    expect(
      normalizeTimerSettings({ mode: 'chess', seconds: 1, alert: { vibrate: false, sound: true } }),
    ).toEqual({
      mode: 'chess',
      seconds: MIN_TIMER_SECONDS,
      alert: { vibrate: false, sound: true },
    });
  });
});

describe('relógio de xadrez (RF-04.2, RF-04.4, RF-04.7)', () => {
  const players = [
    { id: 1, name: 'Ana' },
    { id: 2, name: 'Bia' },
  ];

  it('desconta só o tempo do jogador da vez e passa a vez', () => {
    let clock = startClock(createChessClock(players, 60), 0);
    expect(clockRemaining(clock, 0, 10_000)).toBe(50_000);
    expect(clockRemaining(clock, 1, 10_000)).toBe(60_000);
    clock = nextPlayer(clock, 10_000);
    expect(clock.current).toBe(1);
    expect(clockRemaining(clock, 0, 25_000)).toBe(50_000);
    expect(clockRemaining(clock, 1, 25_000)).toBe(45_000);
    // Depois do último, volta ao primeiro.
    clock = nextPlayer(clock, 25_000);
    expect(clock.current).toBe(0);
  });

  it('pausa e retoma sem perder tempo', () => {
    let clock = startClock(createChessClock(players, 60), 0);
    clock = pauseClock(clock, 5_000);
    expect(clockRemaining(clock, 0, 100_000)).toBe(55_000);
    clock = startClock(clock, 100_000);
    expect(clockRemaining(clock, 0, 101_000)).toBe(54_000);
  });

  it('avisa uma vez quando o tempo acaba, sem tirar o jogador da roda', () => {
    let clock = startClock(createChessClock(players, 10), 0);
    expect(takeExpired(clock, 9_000).expired).toEqual([]);
    const first = takeExpired(clock, 12_000);
    expect(first.expired).toEqual([0]);
    clock = first.clock;
    expect(takeExpired(clock, 13_000).expired).toEqual([]);
    expect(clockRemaining(clock, 0, 13_000)).toBe(0);
    clock = nextPlayer(nextPlayer(clock, 13_000), 14_000);
    expect(clock.current).toBe(0);
  });
});
