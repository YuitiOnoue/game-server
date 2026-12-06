import { applyAction, createMatch, type MatchConfig, type MatchState } from './match';
import { DEFAULT_SCORING } from './scoring';
import { buildSessionSummary } from './summary';
import { DEFAULT_TURN_RULES } from './turns';

const names = { 1: 'Ana', 2: 'Bruno', 3: 'Carla', 4: 'Duda' };

function match(by: 'player' | 'team', points: Record<string, number>, finish = true): MatchState {
  const config: MatchConfig = {
    turnUnit: 'player',
    rules: DEFAULT_TURN_RULES,
    scoring: { ...DEFAULT_SCORING, by },
  };
  const created = createMatch({
    config,
    players: [1, 2, 3, 4],
    teams: [
      [1, 2],
      [3, 4],
    ],
  });
  if (!created.ok) throw new Error(created.error);
  let s = created.match;
  for (const [key, value] of Object.entries(points)) {
    s = applyAction(s, { type: 'setRoundPoints', key, value });
  }
  return finish ? applyAction(s, { type: 'finish' }) : s;
}

it('lista o resultado de cada partida e soma vitórias e empates por jogador (RF-01.8)', () => {
  const summary = buildSessionSummary(
    [
      match('player', { 'p:2': 5 }),
      match('team', { 't:1': 3 }),
      match('player', { 'p:1': 2, 'p:3': 2 }),
      match('player', { 'p:4': 9 }, false),
    ],
    names,
  );
  expect(summary.matches.map((m) => m.text)).toEqual([
    'Bruno venceu',
    'Time 2 venceu',
    'Empate: Ana e Carla',
    'Não encerrada',
  ]);
  expect(summary.standings).toEqual([
    { playerId: 3, name: 'Carla', wins: 1, draws: 1 },
    { playerId: 2, name: 'Bruno', wins: 1, draws: 0 },
    { playerId: 4, name: 'Duda', wins: 1, draws: 0 },
    { playerId: 1, name: 'Ana', wins: 0, draws: 1 },
  ]);
});

it('usa o nome guardado de quem saiu da sessão', () => {
  const s = { ...match('player', { 'p:2': 5 }), departed: { 2: 'Bruno' } };
  const summary = buildSessionSummary([s], { 1: 'Ana' });
  expect(summary.matches[0].text).toBe('Bruno venceu');
  expect(summary.standings[0].name).toBe('Bruno');
});

it('sessão sem partidas tem resumo vazio', () => {
  expect(buildSessionSummary([], names)).toEqual({ matches: [], standings: [] });
});

it('inclui resultados de jogos fora do app como partidas, na ordem (RF-02.10)', () => {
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
  const summary = buildSessionSummary(
    [
      { external: { gameName: 'Futebol', winnerTeam: 1, teams } },
      match('player', { 'p:1': 5 }),
      { external: { gameName: null, winnerTeam: null, teams } },
    ],
    { 1: 'Ana', 2: 'Bruno', 3: 'Carla' },
  );
  expect(summary.matches.map((m) => `${m.number}. ${m.text}`)).toEqual([
    '1. Futebol: Time 2 venceu',
    '2. Ana venceu',
    '3. Jogo fora do app: Empate',
  ]);
  // Duda saiu da sessão: aparece com o nome guardado no resultado.
  expect(summary.standings).toEqual([
    { playerId: 1, name: 'Ana', wins: 1, draws: 1 },
    { playerId: 3, name: 'Carla', wins: 1, draws: 1 },
    { playerId: 4, name: 'Duda', wins: 1, draws: 1 },
    { playerId: 2, name: 'Bruno', wins: 0, draws: 1 },
  ]);
});

it('mostra a colocação final de cada partida encerrada (RF-05.9)', () => {
  const summary = buildSessionSummary(
    [match('player', { 'p:2': 5, 'p:3': 2, 'p:4': 2 }), match('team', { 't:1': 3 }, false)],
    names,
  );
  expect(summary.matches[0].placement).toBe(
    '1º Bruno (5) · 2º Carla (2) · 2º Duda (2) · 4º Ana (0)',
  );
  expect(summary.matches[1].placement).toBeUndefined();
});
