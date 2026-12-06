import { applyAction, createMatch, type MatchAction, type MatchState } from './match';
import { matchPlacement, ordinal } from './placement';
import { DEFAULT_SCORING, type ScoringConfig } from './scoring';
import { DEFAULT_TURN_RULES } from './turns';

function start(scoring: Partial<ScoringConfig> = {}): MatchState {
  const result = createMatch({
    config: {
      turnUnit: 'player',
      rules: DEFAULT_TURN_RULES,
      scoring: { ...DEFAULT_SCORING, ...scoring },
    },
    players: [1, 2, 3, 4],
    teams: [],
  });
  if (!result.ok) throw new Error(result.error);
  return result.match;
}

const run = (s: MatchState, ...actions: MatchAction[]) => actions.reduce(applyAction, s);
const points = (key: string, value: number): MatchAction => ({
  type: 'setRoundPoints',
  key,
  value,
});
const summary = (s: MatchState) =>
  matchPlacement(s).map((p) => `${p.position}:${p.key}:${p.total}`);

describe('colocação (RF-05.9)', () => {
  it('ordena pela maior pontuação e empatados dividem a posição', () => {
    const s = run(start(), points('p:1', 5), points('p:2', 9), points('p:3', 5), {
      type: 'finish',
    });
    expect(summary(s)).toEqual(['1:p:2:9', '2:p:1:5', '2:p:3:5', '4:p:4:0']);
  });

  it('com "menor pontuação vence", o menor fica em 1º', () => {
    const s = run(
      start({ win: { winner: 'lowest', end: { type: 'manual' } } }),
      points('p:1', 5),
      points('p:2', 9),
      points('p:3', 2),
      points('p:4', 7),
      { type: 'finish' },
    );
    expect(summary(s)).toEqual(['1:p:3:2', '2:p:1:5', '3:p:4:7', '4:p:2:9']);
  });

  it('quem vence o desempate manual fica em 1º e o outro empatado em 2º', () => {
    const s = run(start({ tie: 'manual' }), points('p:1', 5), points('p:3', 5), {
      type: 'finish',
      winners: ['p:3'],
    });
    expect(summary(s)).toEqual(['1:p:3:5', '2:p:1:5', '3:p:2:0', '3:p:4:0']);
  });

  it('empate registrado deixa todos os empatados em 1º', () => {
    const s = run(start(), points('p:1', 5), points('p:3', 5), { type: 'finish' });
    expect(summary(s).slice(0, 2)).toEqual(['1:p:1:5', '1:p:3:5']);
  });

  it('marca quem saiu no meio, classificado pelos pontos congelados', () => {
    const s = run(start(), points('p:2', 4));
    const frozen = { ...s, score: { ...s.score, frozen: ['p:2'] } };
    const placement = matchPlacement(frozen);
    expect(placement[0]).toEqual({ key: 'p:2', position: 1, total: 4, departed: true });
  });

  it('formata a posição', () => {
    expect(ordinal(1)).toBe('1º');
    expect(ordinal(12)).toBe('12º');
  });
});
