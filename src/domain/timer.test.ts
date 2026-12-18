import {
  clockRemaining,
  CHESS_PRESETS,
  countFilledTeams,
  createPlayerClock,
  createTeamClock,
  formatTimeControl,
  formatRemaining,
  formatSeconds,
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  nextPlayer,
  normalizeTimerSettings,
  pauseClock,
  startClock,
  stepChessMinutes,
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
      playerOrder: 'list',
      resetOnPass: false,
      chess: { baseSeconds: 300, incrementSeconds: 0 },
    });
    expect(
      normalizeTimerSettings({
        mode: 'player',
        seconds: 1,
        alert: { vibrate: false, sound: true },
        playerOrder: 'shuffle',
        resetOnPass: true,
        chess: { baseSeconds: 10, incrementSeconds: 999 },
      }),
    ).toEqual({
      mode: 'player',
      seconds: MIN_TIMER_SECONDS,
      alert: { vibrate: false, sound: true },
      playerOrder: 'shuffle',
      resetOnPass: true,
      chess: { baseSeconds: 60, incrementSeconds: 60 },
    });
  });

  it('lista os ritmos de xadrez mais jogados (RF-04.12)', () => {
    expect(CHESS_PRESETS.map(formatTimeControl)).toEqual([
      '1 | 0',
      '2 | 1',
      '3 | 0',
      '3 | 2',
      '5 | 0',
      '5 | 3',
      '10 | 0',
      '10 | 5',
      '15 | 10',
      '30 | 0',
    ]);
  });

  it('muda os minutos do xadrez com passos maiores para tempos longos (RF-04.12)', () => {
    expect(stepChessMinutes(1, -1)).toBe(1);
    expect(stepChessMinutes(9, 1)).toBe(10);
    expect(stepChessMinutes(10, 1)).toBe(15);
    expect(stepChessMinutes(10, -1)).toBe(9);
    expect(stepChessMinutes(60, 1)).toBe(75);
    expect(stepChessMinutes(60, -1)).toBe(55);
    expect(stepChessMinutes(180, 1)).toBe(180);
  });
});

describe('tempo por jogador (RF-04.2, RF-04.4, RF-04.7, RF-04.11)', () => {
  const players = [
    { id: 1, name: 'Ana' },
    { id: 2, name: 'Bia' },
  ];

  it('desconta só o tempo do jogador da vez e passa a vez', () => {
    let clock = startClock(createPlayerClock(players, 60), 0);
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
    let clock = startClock(createPlayerClock(players, 60), 0);
    clock = pauseClock(clock, 5_000);
    expect(clockRemaining(clock, 0, 100_000)).toBe(55_000);
    clock = startClock(clock, 100_000);
    expect(clockRemaining(clock, 0, 101_000)).toBe(54_000);
  });

  it('avisa uma vez quando o tempo acaba, sem tirar o jogador da roda', () => {
    let clock = startClock(createPlayerClock(players, 10), 0);
    expect(takeExpired(clock, 9_000).expired).toEqual([]);
    const first = takeExpired(clock, 12_000);
    expect(first.expired).toEqual([0]);
    clock = first.clock;
    expect(takeExpired(clock, 13_000).expired).toEqual([]);
    expect(clockRemaining(clock, 0, 13_000)).toBe(0);
    clock = nextPlayer(nextPlayer(clock, 13_000), 14_000);
    expect(clock.current).toBe(0);
  });

  it('com "resetar ao passar", quem passa a vez volta ao tempo inicial', () => {
    let clock = startClock(createPlayerClock(players, 10, true), 0);
    clock = takeExpired(clock, 12_000).clock;
    expect(clock.expired).toEqual([0]);
    clock = nextPlayer(clock, 12_000);
    expect(clockRemaining(clock, 0, 15_000)).toBe(10_000);
    expect(clock.expired).toEqual([]);
    expect(clockRemaining(clock, 1, 15_000)).toBe(7_000);
  });
});

describe('timer por time (RF-04.16)', () => {
  const teams = [
    [
      { id: 1, name: 'Ana' },
      { id: 2, name: 'Bia' },
    ],
    [],
    [
      { id: 3, name: 'Caio' },
      { id: 4, name: 'Davi' },
    ],
  ];

  it('monta um relógio por time do sorteio, sem os times vazios', () => {
    const clock = createTeamClock(teams, 30);
    expect(clock.kind).toBe('team');
    expect(clock.players).toEqual([
      { id: 0, name: 'Time 1', members: teams[0] },
      { id: 2, name: 'Time 3', members: teams[2] },
    ]);
    expect(clock.remainingMs).toEqual([30_000, 30_000]);
    expect(countFilledTeams(teams)).toBe(2);
  });

  it('usa a ordem pedida (sorteio dos times)', () => {
    const clock = createTeamClock(teams, 30, false, (list) => [...list].reverse());
    expect(clock.players.map((team) => team.name)).toEqual(['Time 3', 'Time 1']);
  });

  it('desconta o tempo do time da vez, passa para o próximo e reseta se pedido', () => {
    let clock = startClock(createTeamClock(teams, 30, true), 0);
    clock = nextPlayer(clock, 10_000);
    expect(clock.current).toBe(1);
    expect(clockRemaining(clock, 0, 12_000)).toBe(30_000);
    expect(clockRemaining(clock, 1, 12_000)).toBe(28_000);
    const result = takeExpired(clock, 41_000);
    expect(result.expired).toEqual([1]);
  });

  it('guarda o modo por time na configuração', () => {
    expect(normalizeTimerSettings({ mode: 'team' }).mode).toBe('team');
  });
});
