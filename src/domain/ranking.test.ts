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
  pairwiseImbalance,
  playerStrengths,
  RANKED_MARGIN,
  rankedSummary,
  rankedGames,
  teamStrength,
  type RankingEntry,
} from './ranking';
import { DEFAULT_SCORING, type WinCondition } from './scoring';
import { divisionKey, drawTeams, enumerateTeams, seededRandom } from './teams';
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

  it('é a média das notas, puxada para a média do grupo com 2 partidas (freio)', () => {
    const strengths = playerStrengths(entries, 'truco', [1, 2], {
      wins: 1,
      position: 0,
      points: 0,
    });
    // Notas 100, 100 (Ana) e 0, 0 (Bruno); média do grupo 50.
    expect(strengths[1]).toBe(75);
    expect(strengths[2]).toBe(25);
  });

  it('uma partida só não leva a força a 0 ou 100', () => {
    const one = [entry('Truco', match({ 'p:1': 10, 'p:2': 5 }))];
    const strengths = playerStrengths(one, 'truco', [1, 2], { wins: 1, position: 0, points: 0 });
    expect(strengths[1]).toBeCloseTo(200 / 3);
    expect(strengths[2]).toBeCloseTo(100 / 3);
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
    const result = drawRankedTeams([1, 2, 3, 4], 2, strengths, undefined, {
      random: seededRandom(1),
    });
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
      { random: seededRandom(2) },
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

  it('varia entre as divisões quase iguais e não repete o último sorteio (RF-02.9)', () => {
    // Seis jogadores parecidos: várias divisões ficam dentro da margem de 3 pontos.
    const close = { 1: 52, 2: 51, 3: 50, 4: 50, 5: 49, 6: 48 };
    const ids = [1, 2, 3, 4, 5, 6];
    const random = seededRandom(7);
    const seen = new Set<string>();
    let previous: number[][] | null = null;
    for (let i = 0; i < 20; i++) {
      const result = drawRankedTeams(ids, 2, close, undefined, { previous, random });
      if (!result.ok) throw new Error(result.error);
      if (previous) expect(divisionKey(result.teams)).not.toBe(divisionKey(previous));
      expect(imbalance(result.teams, close)).toBeLessThanOrEqual(RANKED_MARGIN);
      seen.add(divisionKey(result.teams));
      previous = result.teams;
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('repete o último sorteio quando é a única divisão na margem', () => {
    const previous = [
      [1, 4],
      [2, 3],
    ];
    const result = drawRankedTeams([1, 2, 3, 4], 2, strengths, undefined, {
      previous,
      random: seededRandom(3),
    });
    if (!result.ok) throw new Error(result.error);
    expect(divisionKey(result.teams)).toBe(divisionKey(previous));
  });

  it('busca completa sempre fica na margem da melhor divisão', () => {
    const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const values = { 1: 100, 2: 93, 3: 81, 4: 77, 5: 60, 6: 45, 7: 33, 8: 20, 9: 11, 10: 0 };
    const all = enumerateTeams(ids, 2, undefined, 1000);
    if (!all.ok || !all.divisions) throw new Error('sem divisões');
    // 10 jogadores em 2 times: C(10,5) / 2 divisões.
    expect(all.divisions).toHaveLength(126);
    const best = Math.min(...all.divisions.map((teams) => imbalance(teams, values)));
    for (let seed = 1; seed <= 5; seed++) {
      const result = drawRankedTeams(ids, 2, values, undefined, { random: seededRandom(seed) });
      if (!result.ok) throw new Error(result.error);
      expect(imbalance(result.teams, values)).toBeLessThanOrEqual(best + RANKED_MARGIN + 1e-9);
    }
  });

  it('usa amostragem quando há divisões demais', () => {
    const ids = [1, 2, 3, 4, 5, 6];
    const flat = Object.fromEntries(ids.map((id) => [id, 50]));
    const result = drawRankedTeams(ids, 2, flat, undefined, {
      random: seededRandom(4),
      fullSearchLimit: 3,
      attempts: 20,
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.teams.map((t) => t.length)).toEqual([3, 3]);
  });

  it('respeita jogador fixo e restrições na busca completa (RF-02.5)', () => {
    const ids = [1, 2, 3, 4, 5, 6];
    const values = { 1: 100, 2: 90, 3: 50, 4: 40, 5: 10, 6: 0 };
    for (let seed = 1; seed <= 10; seed++) {
      const result = drawRankedTeams(
        ids,
        3,
        values,
        { fixed: { 1: 2 }, together: [], apart: [[1, 2]] },
        { random: seededRandom(seed) },
      );
      if (!result.ok) throw new Error(result.error);
      expect(result.teams[2]).toContain(1);
      expect(result.teams[2]).not.toContain(2);
    }
  });

  it('entre divisões de mesma diferença, sorteia só as de menor soma entre pares', () => {
    const values = { 1: 70, 2: 80, 3: 30, 4: 70, 5: 10, 6: 60, 7: 80, 8: 50 };
    const ids = [1, 2, 3, 4, 5, 6, 7, 8];
    const all = enumerateTeams(ids, 4, undefined, 1000);
    if (!all.ok || !all.divisions) throw new Error('sem divisões');
    const scored = all.divisions.map((teams) => ({
      score: imbalance(teams, values),
      pairs: pairwiseImbalance(teams, values),
    }));
    const bestPairs = (score: number) =>
      Math.min(...scored.filter((d) => Math.abs(d.score - score) < 1e-9).map((d) => d.pairs));
    for (let seed = 1; seed <= 50; seed++) {
      const result = drawRankedTeams(ids, 4, values, undefined, { random: seededRandom(seed) });
      if (!result.ok) throw new Error(result.error);
      const score = imbalance(result.teams, values);
      expect(pairwiseImbalance(result.teams, values)).toBeCloseTo(bestPairs(score));
    }
    // Caso relatado na revisão: diferença 20 com soma 75 não sai mais (há soma 65).
    const result = drawRankedTeams(ids, 4, values, undefined, { random: seededRandom(42) });
    if (!result.ok) throw new Error(result.error);
    expect(
      imbalance(result.teams, values) === 20 && pairwiseImbalance(result.teams, values) === 75,
    ).toBe(false);
  });

  it('preserva os candidatos do filtro quadrático com empate, tolerância e amostragem', () => {
    const ids = [1, 2, 3, 4, 5, 6, 7, 8];
    const constraints = { fixed: { 1: 0 }, together: [], apart: [[1, 2]] };
    const all = enumerateTeams(ids, 4, constraints, 1000);
    if (!all.ok || !all.divisions) throw new Error('sem divisões');
    const previous = all.divisions[0];
    const previousKey = divisionKey(previous);
    const epsilon = 1e-9;
    const profiles = [
      Object.fromEntries(ids.map((id) => [id, 50])),
      { 1: 70, 2: 80, 3: 30 + epsilon, 4: 70 - epsilon, 5: 10, 6: 60, 7: 80, 8: 50 },
    ];
    for (const strengths of profiles) {
      for (const sampled of [false, true]) {
        for (let seed = 1; seed <= 30; seed++) {
          const random = seededRandom(seed);
          const first = drawTeams(ids, 4, constraints, random);
          if (!first.ok) throw new Error(first.error);
          const sample = new Map([[divisionKey(first.teams), first.teams]]);
          if (sampled) {
            for (let attempt = 1; attempt < 20; attempt++) {
              const next = drawTeams(ids, 4, constraints, random);
              if (next.ok) sample.set(divisionKey(next.teams), next.teams);
            }
          }
          const divisions = sampled ? [...sample.values()] : all.divisions;
          const scored = divisions
            .map((teams) => ({
              key: divisionKey(teams),
              score: imbalance(teams, strengths),
              pairs: pairwiseImbalance(teams, strengths),
            }))
            .sort((a, b) => a.score - b.score || a.pairs - b.pairs);
          const close = scored.filter((d) => d.score <= scored[0].score + RANKED_MARGIN + epsilon);
          const fresh = close.filter((d) => d.key !== previousKey);
          const eligible = fresh.length > 0 ? fresh : close;
          const pool = eligible.filter((d) =>
            eligible.every(
              (other) =>
                Math.abs(other.score - d.score) > epsilon || other.pairs >= d.pairs - epsilon,
            ),
          );
          const expected = pool[Math.floor(random() * pool.length)].key;
          const actual = drawRankedTeams(ids, 4, strengths, constraints, {
            previous,
            random: seededRandom(seed),
            fullSearchLimit: sampled ? 1 : 1000,
            attempts: 20,
          });
          if (!actual.ok) throw new Error(actual.error);
          expect(divisionKey(actual.teams)).toBe(expected);
        }
      }
    }
  });

  it('desempata pela soma das diferenças entre todos os pares', () => {
    expect(pairwiseImbalance([[1], [2], [3]], { 1: 10, 2: 20, 3: 30 })).toBe(40);
  });

  it('resume a força média dos times e a diferença', () => {
    expect(rankedSummary('Truco', [52, 50])).toBe(
      'Equilibrado por Truco. Força média: Time 1 52 · Time 2 50. Diferença: 2 pontos.',
    );
    expect(rankedSummary('Truco', [51, 50, 51])).toMatch(/Diferença: 1 ponto\.$/);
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
