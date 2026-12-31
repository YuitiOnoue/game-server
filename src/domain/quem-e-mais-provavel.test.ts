import {
  advanceMostLikely,
  cleanMostLikelyQuestion,
  contributeMostLikelyQuestion,
  createMostLikelyGame,
  DEFAULT_MOST_LIKELY_CONFIG,
  endMostLikely,
  mostLikelyGuestView,
  mostLikelySecondsLeft,
  mostLikelySuggestions,
  mostLikelySummary,
  saveMostLikelyContributions,
  skipMostLikely,
  uniqueMostLikelyQuestions,
  voteMostLikely,
  type MostLikelyConfig,
} from './quem-e-mais-provavel';
import {
  MOST_LIKELY_CATEGORIES,
  mostLikelyQuestionBank,
} from './quem-e-mais-provavel-questions';

const players = [
  { id: 1, name: 'Ana' },
  { id: 2, name: 'Bia' },
  { id: 3, name: 'Caio' },
];
const ids = players.map((p) => p.id);
const bank = ['perder o voo', 'rir na festa', 'fazer uma viagem', 'cozinhar', 'cantar', 'dançar'];
const random = () => 0;

function start(config: Partial<MostLikelyConfig> = {}) {
  return createMostLikelyGame(
    'game-1',
    'ABCDE',
    players,
    ids,
    { ...DEFAULT_MOST_LIKELY_CONFIG, ...config },
    bank,
    1000,
    random,
  )!;
}

test('QMP-01: requires three distinct connected players and a valid configuration', () => {
  expect(
    createMostLikelyGame('g', 'ABCDE', players, [1, 2], DEFAULT_MOST_LIKELY_CONFIG, bank, 0),
  ).toBeNull();
  expect(
    createMostLikelyGame(
      'g',
      'ABCDE',
      players.slice(0, 2),
      ids,
      DEFAULT_MOST_LIKELY_CONFIG,
      bank,
      0,
    ),
  ).toBeNull();
  expect(start().config.scored).toBe(false);
});

test('QMP-02: factory bank has 100 unique, valid Portuguese questions', () => {
  const questions = mostLikelyQuestionBank(MOST_LIKELY_CATEGORIES);
  expect(questions).toHaveLength(100);
  expect(uniqueMostLikelyQuestions(questions)).toHaveLength(100);
  expect(cleanMostLikelyQuestion('Quem é mais provável de PERDER o voo?')).toBe(
    'Quem é mais provável de pERDER o voo?',
  );
  expect(uniqueMostLikelyQuestions(['rir na FESTA', 'Rir na fésta?'])).toHaveLength(1);
  expect(cleanMostLikelyQuestion('???')).toBeNull();
  expect(cleanMostLikelyQuestion('Quem é mais provável de?')).toBeNull();
  expect(cleanMostLikelyQuestion('x'.repeat(201))).toBeNull();
});

test('QMP-02: accepts contributions without changing an active question and prioritizes them', () => {
  const game = start();
  const contributed = contributeMostLikelyQuestion(game, game.id, 2, 'virar famoso');
  expect(contributed.question).toBe(game.question);
  expect(contributeMostLikelyQuestion(contributed, game.id, 1, 'Virar famóso?')).toBe(contributed);
  expect(contributeMostLikelyQuestion(contributed, 'old-game', 1, 'outra')).toBe(contributed);
  expect(contributeMostLikelyQuestion(contributed, game.id, 99, 'outra')).toBe(contributed);
  expect(contributeMostLikelyQuestion(contributed, game.id, 1, game.question)).toBe(contributed);
  const next = skipMostLikely(contributed, game.round, 2000, random);
  expect(next.question).toBe('Quem é mais provável de virar famoso?');
  expect(next.results).toHaveLength(0);
  const fallback = skipMostLikely(next, next.round, 3000, random);
  expect(fallback.question).toBe('Quem é mais provável de rir na festa?');
});

test('QMP-02: five suggestions are distinct and exclude used and pending questions', () => {
  const game = start();
  expect(mostLikelySuggestions(game, random)).toHaveLength(5);
  const added = contributeMostLikelyQuestion(game, game.id, 2, 'cantar');
  const suggestions = mostLikelySuggestions(added, random);
  expect(suggestions).toHaveLength(4);
  expect(suggestions).not.toContain(game.question);
  expect(suggestions).not.toContain('Quem é mais provável de cantar?');
  expect(new Set(suggestions).size).toBe(suggestions.length);
  expect(added.contributions).toHaveLength(1);
});

test('QMP-03: self-vote, stale and duplicate votes, secrecy and aggregate result', () => {
  const game = start({ scored: true });
  const one = voteMostLikely(game, game.id, game.round, 1, 1);
  expect(one.phase).toBe('voting');
  expect(voteMostLikely(one, game.id, game.round, 1, 2)).toBe(one);
  expect(voteMostLikely(one, game.id, game.round - 1, 2, 1)).toBe(one);
  expect(voteMostLikely(one, game.id, game.round, 99, 1)).toBe(one);
  expect(voteMostLikely(one, game.id, game.round, 2, 99)).toBe(one);
  expect(mostLikelyGuestView(one, 99)).toBeNull();
  const view = mostLikelyGuestView(one, 2)!;
  expect(view.confirmed).toBe(false);
  expect(view.confirmedCount).toBe(1);
  expect(view.results).toEqual([]);
  expect(view).not.toHaveProperty('votes');
  expect(view).not.toHaveProperty('contributions');
  expect(view).not.toHaveProperty('bank');
  expect(mostLikelyGuestView(one, 1)?.confirmed).toBe(true);
  const two = voteMostLikely(one, game.id, game.round, 2, 1);
  const result = voteMostLikely(two, game.id, game.round, 3, 2);
  expect(result.phase).toBe('result');
  expect(result.votes).toEqual([]);
  expect(result.results[0].totals).toEqual([
    { id: 1, votes: 2 },
    { id: 2, votes: 1 },
    { id: 3, votes: 0 },
  ]);
  expect(result.scores.map((p) => p.points)).toEqual([1, 1, 0]);
  expect(voteMostLikely(result, game.id, game.round, 3, 1)).toBe(result);
  expect(mostLikelySummary(result)).not.toHaveProperty('votes');
});

test('QMP-03: ties retain all leaders; points are optional', () => {
  for (const scored of [true, false]) {
    const game = start({ scored });
    const result = ids.reduce(
      (state, id) => voteMostLikely(state, game.id, game.round, id, id),
      game,
    );
    expect(result.results[0].leaders).toEqual(ids);
    expect(result.scores.map((p) => p.points)).toEqual(scored ? [1, 1, 1] : [0, 0, 0]);
    expect(mostLikelySummary(result)?.scores).toEqual(scored ? result.scores : undefined);
  }
});

test('QMP-04: expiry does not close voting; skip does not create points or a partial result', () => {
  const game = start({ seconds: 15, scored: true });
  expect(mostLikelySecondsLeft(game, 1000)).toBe(15);
  expect(mostLikelySecondsLeft(game, 16000)).toBe(0);
  const one = voteMostLikely(game, game.id, game.round, 1, 2);
  expect(advanceMostLikely(one, one.round, 17000, random)).toBe(one);
  const next = skipMostLikely(one, one.round, 17000, random);
  expect(next.round).toBe(2);
  expect(next.results).toEqual([]);
  expect(next.votes).toEqual([]);
  expect(next.scores.map((p) => p.points)).toEqual([0, 0, 0]);
  expect(voteMostLikely(next, game.id, game.round, 2, 2)).toBe(next);
  const ended = endMostLikely(one);
  expect(mostLikelySummary(ended)).toBeNull();
  expect(mostLikelyGuestView(ended, 2)?.confirmedCount).toBe(0);
});

test('QMP-04: finite count uses completed questions; unlimited ends at exhaustion', () => {
  for (const count of [5, 0] as const) {
    let game = start({ count });
    while (game.phase === 'voting') {
      const { round, id } = game;
      game = ids.reduce((state, player) => voteMostLikely(state, id, round, player, 1), game);
      game = advanceMostLikely(game, round, 1000, random);
    }
    expect(game.phase).toBe('finished');
    expect(game.results).toHaveLength(count || bank.length);
    expect(new Set(game.used).size).toBe(game.used.length);
  }
});

test('QMP-05: only explicitly selected contributions are saved after finishing', () => {
  let game = start();
  game = contributeMostLikelyQuestion(game, game.id, 1, 'virar famoso');
  game = contributeMostLikelyQuestion(game, game.id, 2, 'organizar uma festa');
  expect(saveMostLikelyContributions(game, [], game.contributions)).toEqual([]);
  const finished = endMostLikely(game);
  expect(saveMostLikelyContributions(finished, [], ['virar famoso', 'inexistente'])).toEqual([
    'Quem é mais provável de virar famoso?',
  ]);
  expect(saveMostLikelyContributions(finished, ['Virar famóso'], ['virar famoso'])).toHaveLength(1);
  expect(contributeMostLikelyQuestion(finished, game.id, 1, 'mais uma')).toBe(finished);
});

test('QMP-04: serializable state preserves contributions and vote confirmation on resume', () => {
  let game = start();
  game = contributeMostLikelyQuestion(game, game.id, 1, 'virar famoso');
  game = voteMostLikely(game, game.id, game.round, 2, 1);
  const resumed: typeof game = JSON.parse(JSON.stringify(game));
  expect(mostLikelyGuestView(resumed, 2)?.confirmed).toBe(true);
  expect(voteMostLikely(resumed, game.id, game.round, 2, 3)).toBe(resumed);
  expect(resumed.contributions).toEqual(game.contributions);
  expect(mostLikelyGuestView(resumed, 1)).not.toHaveProperty('votes');
});
