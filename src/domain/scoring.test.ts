import {
  addPoints,
  closeRound,
  createScoreSheet,
  DEFAULT_SCORING,
  detectVictory,
  addCompetitor,
  freezeCompetitor,
  setRoundPoints,
  totals,
  type ScoringConfig,
} from './scoring';

const cfg = (partial: Partial<ScoringConfig> = {}): ScoringConfig => ({
  ...DEFAULT_SCORING,
  ...partial,
});

describe('placar', () => {
  it('soma pontos por rodada (RF-05.2, RF-05.5)', () => {
    let s = createScoreSheet(['p:1', 'p:2']);
    s = addPoints(s, cfg(), 'p:1', 1);
    s = addPoints(s, cfg(), 'p:1', 1);
    s = closeRound(s);
    s = setRoundPoints(s, cfg(), 'p:2', 7);
    expect(s.rounds).toEqual([{ 'p:1': 2 }, { 'p:2': 7 }]);
    expect(totals(s)).toEqual({ 'p:1': 2, 'p:2': 7 });
  });

  it('sem pontuação negativa, o total não fica abaixo de zero (RF-05.6)', () => {
    let s = createScoreSheet(['p:1']);
    s = addPoints(s, cfg(), 'p:1', 3);
    s = closeRound(s);
    const same = addPoints(setRoundPoints(s, cfg(), 'p:1', -10), cfg(), 'p:1', -1);
    expect(totals(same)['p:1']).toBe(0);
    expect(addPoints(createScoreSheet(['p:1']), cfg(), 'p:1', -1)).toEqual(
      createScoreSheet(['p:1']),
    );
  });

  it('com pontuação negativa, aceita total abaixo de zero', () => {
    const s = addPoints(createScoreSheet(['p:1']), cfg({ allowNegative: true }), 'p:1', -2);
    expect(totals(s)['p:1']).toBe(-2);
  });

  it('ignora quem não está no placar', () => {
    const s = createScoreSheet(['p:1']);
    expect(addPoints(s, cfg(), 'p:9', 1)).toBe(s);
  });

  it('quem saiu fica com os pontos congelados (RF-01.7)', () => {
    const s = freezeCompetitor(addPoints(createScoreSheet(['p:1', 'p:2']), cfg(), 'p:1', 2), 'p:1');
    expect(s.competitors).toEqual(['p:1', 'p:2']);
    expect(addPoints(s, cfg(), 'p:1', 1)).toBe(s);
    expect(totals(s)).toEqual({ 'p:1': 2, 'p:2': 0 });
  });

  it('quem chega entra com os pontos informados (RF-01.7)', () => {
    let s = addCompetitor(createScoreSheet(['p:1']), cfg(), 'p:2', 5);
    s = addPoints(s, cfg(), 'p:2', 1);
    expect(totals(s)).toEqual({ 'p:1': 0, 'p:2': 6 });
    expect(s.rounds).toEqual([{ 'p:2': 1 }]);
    expect(totals(addCompetitor(createScoreSheet([]), cfg(), 'p:3', -4))).toEqual({ 'p:3': 0 });
    expect(
      totals(addCompetitor(createScoreSheet([]), cfg({ allowNegative: true }), 'p:3', -4)),
    ).toEqual({ 'p:3': -4 });
  });
});

describe('condição de vitória (RF-05.3)', () => {
  const sheet = (points: Record<string, number>) => {
    let s = createScoreSheet(Object.keys(points));
    for (const [k, v] of Object.entries(points))
      s = setRoundPoints(s, cfg({ allowNegative: true }), k, v);
    return s;
  };

  it('primeiro a atingir X pontos', () => {
    const win = { winner: 'highest', end: { type: 'score', target: 12 } } as const;
    expect(detectVictory(sheet({ a: 11, b: 5 }), win)).toBeNull();
    expect(detectVictory(sheet({ a: 12, b: 5 }), win)).toEqual(['a']);
  });

  it('menor pontuação vence quando alguém chega ao limite', () => {
    const win = { winner: 'lowest', end: { type: 'score', target: 100 } } as const;
    expect(detectVictory(sheet({ a: 101, b: 40, c: 60 }), win)).toEqual(['b']);
  });

  it('número fixo de rodadas, com empate', () => {
    const win = { winner: 'highest', end: { type: 'rounds', count: 1 } } as const;
    const s = sheet({ a: 3, b: 3 });
    expect(detectVictory(s, win)).toBeNull();
    expect(detectVictory(closeRound(s), win)).toEqual(['a', 'b']);
  });

  it('modo manual nunca encerra sozinho', () => {
    expect(detectVictory(sheet({ a: 999 }), DEFAULT_SCORING.win)).toBeNull();
  });
});
