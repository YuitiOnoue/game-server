import {
  addCompetitor,
  closeRound,
  createScoreSheet,
  DEFAULT_SCORING,
  setRoundPoints,
} from './scoring';
import { overlapOffsets, scoreTimeline } from './timeline';

const sheetWith = (...rounds: Record<string, number>[]) => {
  let sheet = createScoreSheet(['p:1', 'p:2']);
  rounds.forEach((round, i) => {
    if (i > 0) sheet = closeRound(sheet);
    for (const [key, value] of Object.entries(round))
      sheet = setRoundPoints(sheet, { ...DEFAULT_SCORING, allowNegative: true }, key, value);
  });
  return sheet;
};

describe('evolução do placar (RF-05.10)', () => {
  it('acumula os pontos rodada a rodada', () => {
    const timeline = scoreTimeline(
      sheetWith({ 'p:1': 3, 'p:2': 1 }, { 'p:1': -1, 'p:2': 4 }),
      true,
    );
    expect(timeline.rounds.map((r) => r.totals)).toEqual([
      { 'p:1': 3, 'p:2': 1 },
      { 'p:1': 2, 'p:2': 5 },
    ]);
    expect(timeline.rounds[1].points).toEqual({ 'p:1': -1, 'p:2': 4 });
    expect(timeline.min).toBe(0);
    expect(timeline.max).toBe(5);
  });

  it('não mostra a rodada aberta vazia no fim', () => {
    const sheet = closeRound(sheetWith({ 'p:1': 3 }));
    expect(scoreTimeline(sheet, true).rounds).toHaveLength(1);
  });

  it('marca a rodada aberta com pontos como em andamento', () => {
    const sheet = sheetWith({ 'p:1': 3 }, { 'p:2': 2 });
    const timeline = scoreTimeline(sheet, false);
    expect(timeline.rounds.map((r) => r.inProgress)).toEqual([false, true]);
    expect(scoreTimeline(sheet, true).rounds[1].inProgress).toBe(false);
  });

  it('sem pontos, mostra só a 1ª rodada', () => {
    const timeline = scoreTimeline(createScoreSheet(['p:1']), false);
    expect(timeline.rounds).toHaveLength(1);
    expect(timeline.rounds[0].totals).toEqual({ 'p:1': 0 });
  });

  it('quem entrou no meio começa com os pontos iniciais', () => {
    const sheet = addCompetitor(sheetWith({ 'p:1': 3 }), DEFAULT_SCORING, 'p:3', 10);
    const timeline = scoreTimeline(sheet, false);
    expect(timeline.start['p:3']).toBe(10);
    expect(timeline.max).toBe(10);
  });
});

describe('linhas sobrepostas no gráfico (RF-05.10)', () => {
  it('afasta quem tem o mesmo total no mesmo ponto', () => {
    // Bot3 e Bot4 fazem 0, 3, 2 e depois se separam; Bot6 encontra o Bot3 no fim.
    const offsets = overlapOffsets(
      [
        [0, 3, 2, 3],
        [0, 3, 2, 5],
        [0, 1, 2, 3],
      ],
      4,
    );
    expect(offsets).toEqual([
      [-4, -2, -4, -2],
      [0, 2, 0, 0],
      [4, 0, 4, 2],
    ]);
  });

  it('não mexe em quem está sozinho no ponto', () => {
    expect(
      overlapOffsets(
        [
          [0, 1],
          [0, 2],
        ],
        3,
      ),
    ).toEqual([
      [-1.5, 0],
      [1.5, 0],
    ]);
  });
});
