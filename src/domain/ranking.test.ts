import type { ExternalResult } from './external-result';
import { applyAction, createMatch, type MatchConfig, type MatchState } from './match';
import {
  combinedNote,
  DEFAULT_WEIGHTS,
  drawRankedTeams,
  externalNotes,
  gameKey,
  imbalance,
  matchNotes,
  normalizeWeights,
  playerStrengths,
  rankedGames,
  teamStrength,
  type RankingEntry,
} from './ranking';
import { DEFAULT_SCORING, type WinCondition } from './scoring';
import { seededRandom } from './teams';
import { DEFAULT_TURN_RULES } from './turns';

function match(
  points: Record<string, number>,
  opts: { by?: 'player' | 'team'; winner?: WinCondition['winner']; finish?: boolean } = {},
): MatchState {
  const config: MatchConfig = {
    turnUnit: 'player',
    rules: DEFAULT_TURN_RULES,
    scoring: {
      ...DEFAULT_SCORING,
      by: opts.by ?? 'player',
      win: { winner: opts.winner ?? 'highest', end: { type: 'manual' } },
    },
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
  return opts.finish === false ? s : applyAction(s, { type: 'finish' });
}

const entry = (gameName: string | null, state: MatchState): RankingEntry => ({
  kind: 'match',
  gameName,
  state,
});

const external = (gameName: string | null, winnerTeam: number | null): RankingEntry => ({
  kind: 'external',
  result: {
    gameName,
    winnerTeam,
    teams: [
      [
        { playerId: 1, name: 'Ana' },
        { playerId: 2, name: 'Bruno' },
      ],
      [
        { playerId: 3, name: 'Carla' },
        { playerId: 4, name: 'Duda' },
      ],
    ],
  },
});

describe('jogo do ranking (RF-02.3.2)', () => {
  it('ignora maiúsculas, acentos e espaços sobrando', () => {
    expect(gameKey('  Mímica ')).toBe('mimica');
    expect(gameKey('TRUCO  paulista')).toBe(gameKey('truco paulista'));
  });

  it('lista os jogos com partidas encerradas, do mais jogado para o menos jogado', () => {
    const games = rankedGames([
      entry('Truco', match({ 'p:1': 3 })),
      entry('truco', match({ 'p:2': 3 })),
      entry('Copas', match({ 'p:1': 3 })),
      entry('Uno', match({ 'p:1': 3 }, { finish: false })),
      entry(null, match({ 'p:1': 1 })),
      external(null, 0),
    ]);
    expect(games).toEqual([
      { key: 'truco', label: 'truco', count: 2 },
      { key: 'copas', label: 'Copas', count: 1 },
      { key: 'jogo fora do app', label: 'Jogo fora do app', count: 1 },
      { key: 'partida sem nome', label: 'Partida sem nome', count: 1 },
    ]);
  });
});

describe('notas de uma partida (RF-02.3.1)', () => {
  it('dá vitória, posição e pontos de 0 a 100', () => {
    const notes = matchNotes(match({ 'p:1': 10, 'p:2': 6, 'p:3': 6, 'p:4': 0 }));
    expect(notes.get(1)).toEqual({ wins: 100, position: 100, points: 100 });
    // Bruno e Carla empatam em 2º lugar.
    expect(notes.get(2)).toEqual({ wins: 0, position: (2 / 3) * 100, points: 60 });
    expect(notes.get(3)).toEqual(notes.get(2));
    expect(notes.get(4)).toEqual({ wins: 0, position: 0, points: 0 });
  });

  it('inverte posição e pontos quando a menor pontuação vence', () => {
    const notes = matchNotes(match({ 'p:1': 10, 'p:2': 0 }, { winner: 'lowest' }));
    // 3 e 4 também têm 0: empatam com o 2 no placar e dividem a vitória.
    expect(notes.get(2)?.wins).toBe(50);
    expect(notes.get(1)).toEqual({ wins: 0, position: 0, points: 0 });
  });

  it('empate vale 50 na vitória', () => {
    const notes = matchNotes(match({ 'p:1': 5, 'p:2': 5 }));
    expect(notes.get(1)?.wins).toBe(50);
    expect(notes.get(1)?.position).toBe(100);
    expect(notes.get(3)?.wins).toBe(0);
  });

  it('partida por time dá a nota do time a cada jogador', () => {
    const notes = matchNotes(match({ 't:1': 4 }, { by: 'team' }));
    expect(notes.get(3)).toEqual({ wins: 100, position: 100, points: 100 });
    expect(notes.get(4)).toEqual(notes.get(3));
    expect(notes.get(1)).toEqual({ wins: 0, position: 0, points: 0 });
  });

  it('partida não encerrada não dá nota', () => {
    expect(matchNotes(match({ 'p:1': 1 }, { finish: false })).size).toBe(0);
  });

  it('resultado fora do app só tem vencedor: as três notas seguem a vitória', () => {
    const result = (external('Vôlei', 1) as { result: ExternalResult }).result;
    const notes = externalNotes(result);
    expect(notes.get(3)).toEqual({ wins: 100, position: 100, points: 100 });
    expect(notes.get(1)).toEqual({ wins: 0, position: 0, points: 0 });
    const draw = externalNotes({ ...result, winnerTeam: null });
    expect(draw.get(1)).toEqual({ wins: 50, position: 50, points: 50 });
  });
});

describe('pesos (RF-02.3.1)', () => {
  it('padrão: vitórias 2, posição 1, pontos 1', () => {
    expect(DEFAULT_WEIGHTS).toEqual({ wins: 2, position: 1, points: 1 });
    expect(combinedNote({ wins: 100, position: 0, points: 0 }, DEFAULT_WEIGHTS)).toBe(50);
  });

  it('limita os pesos de 0 a 3 e volta ao padrão se todos forem zero', () => {
    expect(normalizeWeights({ wins: 9, position: -1, points: 1.6 })).toEqual({
      wins: 3,
      position: 0,
      points: 2,
    });
    expect(normalizeWeights({ wins: 0, position: 0, points: 0 })).toEqual(DEFAULT_WEIGHTS);
    expect(normalizeWeights(undefined)).toEqual(DEFAULT_WEIGHTS);
  });
});

describe('força dos jogadores', () => {
  const entries = [
    entry('Truco', match({ 'p:1': 10, 'p:2': 5 })),
    entry('Truco', match({ 'p:1': 8, 'p:2': 2 })),
    entry('Copas', match({ 'p:2': 10 })),
  ];

  it('é a média das notas do jogador naquele jogo', () => {
    const strengths = playerStrengths(entries, 'truco', [1, 2, 3, 4], {
      wins: 1,
      position: 0,
      points: 0,
    });
    expect(strengths[1]).toBe(100);
    expect(strengths[2]).toBe(0);
  });

  it('quem não tem histórico recebe a média do grupo', () => {
    const strengths = playerStrengths(entries, 'truco', [1, 2, 5], {
      wins: 1,
      position: 0,
      points: 0,
    });
    expect(strengths[5]).toBe(50);
  });

  it('sem histórico nenhum, todos ficam com 50', () => {
    expect(playerStrengths(entries, 'uno', [1, 2])).toEqual({ 1: 50, 2: 50 });
  });
});

describe('sorteio ranqueado (RF-02.3)', () => {
  const strengths = { 1: 100, 2: 90, 3: 10, 4: 0 };

  it('separa os mais fortes', () => {
    const result = drawRankedTeams([1, 2, 3, 4], 2, strengths, undefined, seededRandom(1));
    if (!result.ok) throw new Error(result.error);
    const teamOf1 = result.teams.find((t) => t.includes(1))!;
    // {Ana, Duda} x {Bruno, Carla}: médias 50 e 50.
    expect(teamOf1).toContain(4);
    expect(imbalance(result.teams, strengths)).toBe(0);
  });

  it('respeita as restrições de formação (RF-02.5)', () => {
    const result = drawRankedTeams(
      [1, 2, 3, 4],
      2,
      strengths,
      { fixed: {}, together: [[1, 2]], apart: [] },
      seededRandom(2),
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.teams.find((t) => t.includes(1))).toContain(2);
  });

  it('repassa o erro quando as restrições são impossíveis', () => {
    const result = drawRankedTeams([1, 2, 3, 4], 2, strengths, {
      fixed: {},
      together: [],
      apart: [[1, 2, 3]],
    });
    expect(result).toEqual({ ok: false, error: 'tooManyApart' });
  });

  it('calcula a força média do time', () => {
    expect(teamStrength([1, 4], strengths)).toBe(50);
    expect(teamStrength([], strengths)).toBe(0);
  });
});

describe('partida encerrada sem vencedor (RF-05.11)', () => {
  it('fica fora dos jogos ranqueados e da força', () => {
    const stopped = applyAction(match({ 'p:1': 9 }, { finish: false }), {
      type: 'finish',
      stopped: true,
    });
    expect(matchNotes(stopped).size).toBe(0);
    expect(rankedGames([entry('Uno', stopped)])).toEqual([]);
    expect(playerStrengths([entry('Uno', stopped)], 'uno', [1, 2])).toEqual({ 1: 50, 2: 50 });
  });
});
