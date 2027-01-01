import {
  advanceMostLikely,
  cleanMostLikelyQuestion,
  contributeMostLikelyQuestion,
  createMostLikelyGame,
  DEFAULT_MOST_LIKELY_CONFIG,
  MAX_MOST_LIKELY_PLAYERS,
  endMostLikely,
  mostLikelyCompletion,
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
  DEFAULT_MOST_LIKELY_CATEGORIES,
  MOST_LIKELY_CATEGORIES,
  MOST_LIKELY_QUESTION_BANK,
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

function writing(config: Partial<MostLikelyConfig> = {}) {
  return createMostLikelyGame(
    'game-1',
    'ABCDE',
    players,
    ids,
    { ...DEFAULT_MOST_LIKELY_CONFIG, ...config },
    bank,
  )!;
}

/** Nobody wrote: the host moves on and the bank gives the question. */
function start(config: Partial<MostLikelyConfig> = {}) {
  return skipMostLikely(writing(config), 0, 1000, random);
}

test('QMP-01: requires three distinct connected players and a valid configuration', () => {
  expect(
    createMostLikelyGame('g', 'ABCDE', players, [1, 2], DEFAULT_MOST_LIKELY_CONFIG, bank),
  ).toBeNull();
  expect(
    createMostLikelyGame('g', 'ABCDE', players.slice(0, 2), ids, DEFAULT_MOST_LIKELY_CONFIG, bank),
  ).toBeNull();
  expect(start().config.resultMode).toBe('open');
  expect(start().config.count).toBe(0);
});

test('QMP-02: factory bank has 180 unique, valid Portuguese questions', () => {
  const questions = mostLikelyQuestionBank(MOST_LIKELY_CATEGORIES);
  expect(questions).toHaveLength(180);
  expect(uniqueMostLikelyQuestions(questions)).toHaveLength(180);
  expect(MOST_LIKELY_CATEGORIES).toHaveLength(10);
  expect(MOST_LIKELY_CATEGORIES).not.toContain('Relacionamentos');
  expect(DEFAULT_MOST_LIKELY_CATEGORIES).toHaveLength(8);
  expect(DEFAULT_MOST_LIKELY_CATEGORIES).not.toContain('Polêmicas');
  expect(DEFAULT_MOST_LIKELY_CATEGORIES).not.toContain('Sem filtro');
  expect(mostLikelyQuestionBank(DEFAULT_MOST_LIKELY_CATEGORIES)).toHaveLength(140);
  for (const category of ['Amizades', 'Polêmicas', 'Sem filtro', 'Vida adulta'] as const) {
    expect(MOST_LIKELY_QUESTION_BANK[category]).toHaveLength(20);
  }
  expect(uniqueMostLikelyQuestions(['rir na FESTA', 'Rir na fésta?'])).toHaveLength(1);
  expect(cleanMostLikelyQuestion('???')).toBeNull();
  expect(cleanMostLikelyQuestion('Quem é mais provável de?')).toBeNull();
  expect(cleanMostLikelyQuestion('x'.repeat(201))).toBeNull();
});

test.each([
  ['PERDER o voo', 'Quem é mais provável de perder o voo?'],
  ['Quem é mais provável de PERDER o voo?', 'Quem é mais provável de perder o voo?'],
  ['Quem é o mais provável de perder o voo?', 'Quem é mais provável de perder o voo?'],
  [
    'Quem é mais provável de perder o voo?'.normalize('NFD'),
    'Quem é mais provável de perder o voo?',
  ],
  ['Quem é a pessoa mais provável de perder o voo?', 'Quem é mais provável de perder o voo?'],
  ['Quem é mais provável de: perder o voo', 'Quem é mais provável de perder o voo?'],
  ['perder o voo!?.', 'Quem é mais provável de perder o voo?'],
  ['Quem é mais provável que perca o voo?', 'Quem é mais provável que perca o voo?'],
  ['ESQUECER o CPF.', 'Quem é mais provável de esquecer o CPF?'],
])('QMP-02: normaliza a pergunta %s', (raw, expected) => {
  expect(cleanMostLikelyQuestion(raw)).toBe(expected);
  expect(cleanMostLikelyQuestion(expected)).toBe(expected);
});

test('QMP-02: the completion of a suggestion rebuilds the same question', () => {
  expect(mostLikelyCompletion('Quem é mais provável de perder o voo?')).toBe('perder o voo');
  const que = 'Quem é mais provável que perca o voo?';
  expect(mostLikelyCompletion(que)).toBe(que);
  for (const question of mostLikelyQuestionBank(MOST_LIKELY_CATEGORIES)) {
    expect(cleanMostLikelyQuestion(mostLikelyCompletion(question))).toBe(question);
  }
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
  expect(skipMostLikely(next, next.round, 3000, random).phase).toBe('writing');
});

test('QMP-02: everyone writes one question before the vote and again when they run out', () => {
  const write = (game: ReturnType<typeof writing>, id: number, text: string) =>
    contributeMostLikelyQuestion(game, game.id, id, text, 1000, random);
  let game = writing({ seconds: 15 });
  expect(game).toMatchObject({ phase: 'writing', round: 0, question: '', deadline: null });
  expect(voteMostLikely(game, game.id, 0, 1, 1)).toBe(game);
  game = write(game, 1, 'virar famoso');
  expect(write(game, 1, 'cair da cadeira')).toBe(game);
  expect(write(game, 2, 'Virar famóso')).toBe(game);
  expect(mostLikelyGuestView(game, 1)).toMatchObject({ confirmed: true, confirmedCount: 1 });
  expect(mostLikelyGuestView(game, 2)).toMatchObject({ confirmed: false, question: '' });
  game = write(game, 2, 'cair da cadeira');
  expect(game.phase).toBe('writing');
  game = write(game, 3, 'perder a chave');
  expect(game).toMatchObject({ phase: 'voting', round: 1, deadline: 16000 });

  for (let round = 1; round <= 3; round++) {
    expect(game).toMatchObject({ phase: 'voting', round });
    expect(game.contributions).toContain(game.question);
    game = ids.reduce((state, id) => voteMostLikely(state, game.id, round, id, 1), game);
    game = advanceMostLikely(game, round, 2000, random);
  }
  expect(game).toMatchObject({ phase: 'writing', round: 3, deadline: null });
  expect(mostLikelyGuestView(game, 1)).toMatchObject({
    confirmed: false,
    confirmedCount: 0,
    results: [],
  });
});

test('QMP-04: the host may stop waiting for writers; the bank covers an empty queue', () => {
  const game = writing();
  const one = contributeMostLikelyQuestion(game, game.id, 2, 'virar famoso');
  expect(skipMostLikely(one, 1, 1000, random)).toBe(one);
  expect(skipMostLikely(one, 0, 1000, random).question).toBe(
    'Quem é mais provável de virar famoso?',
  );
  expect(skipMostLikely(game, 0, 1000, random).question).toBe(
    'Quem é mais provável de perder o voo?',
  );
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
  const game = start();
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
  expect(result.results[0]).toMatchObject({
    totals: [
      { id: 1, votes: 2 },
      { id: 2, votes: 1 },
      { id: 3, votes: 0 },
    ],
    scorers: [1, 2],
    mode: 'open',
  });
  expect(result.scores.map((p) => p.points)).toEqual([1, 1, 0]);
  expect(voteMostLikely(result, game.id, game.round, 3, 1)).toBe(result);
  expect(mostLikelySummary(result)).toBeNull();
  expect(mostLikelySummary(endMostLikely(result))).not.toHaveProperty('votes');
});

test('QMP-03: ties retain all leaders and award a point in both modes', () => {
  for (const resultMode of ['open', 'hidden'] as const) {
    const game = start({ resultMode });
    const result = ids.reduce(
      (state, id) => voteMostLikely(state, game.id, game.round, id, id),
      game,
    );
    expect(result.results[0].leaders).toEqual(ids);
    expect(result.scores.map((p) => p.points)).toEqual([1, 1, 1]);
    expect(mostLikelySummary(endMostLikely(result))?.scores).toEqual(result.scores);
  }
});

test('QMP-03: hidden mode retains only leaders and hides scores until the end', () => {
  const game = start({ resultMode: 'hidden' });
  const one = voteMostLikely(game, game.id, game.round, 1, 2);
  expect(mostLikelyGuestView(one, 1)?.scores).toBeUndefined();
  const two = voteMostLikely(one, game.id, game.round, 2, 1);
  const result = voteMostLikely(two, game.id, game.round, 3, 2);
  const expected = {
    round: 1,
    question: game.question,
    mode: 'hidden',
    leaders: [2],
  };
  expect(result.results).toEqual([expected]);
  expect(result.scores.map((p) => p.points)).toEqual([1, 0, 1]);
  for (const player of players) {
    const view = mostLikelyGuestView(result, player.id);
    expect(view?.results).toEqual([expected]);
    expect(view?.scores).toBeUndefined();
    expect(view).not.toHaveProperty('votes');
  }
  expect(mostLikelySummary(result)).toBeNull();
  const waiting = advanceMostLikely(result, result.round, 2000, random);
  expect(mostLikelyGuestView(waiting, 2)?.scores).toBeUndefined();
  const next = skipMostLikely(waiting, waiting.round, 2000, random);
  expect(mostLikelyGuestView(next, 2)?.scores).toBeUndefined();
  const finished = endMostLikely(next);
  expect(mostLikelyGuestView(finished, 2)?.scores).toEqual(result.scores);
  expect(mostLikelySummary(finished)).toEqual({
    resultMode: 'hidden',
    players,
    results: [expected],
    scores: result.scores,
  });
});

test('QMP-04: expiry does not close voting; skip does not create points or a partial result', () => {
  const game = start({ seconds: 15 });
  expect(mostLikelySecondsLeft(game, 1000)).toBe(15);
  expect(mostLikelySecondsLeft(game, 16000)).toBe(0);
  const one = voteMostLikely(game, game.id, game.round, 1, 2);
  expect(advanceMostLikely(one, one.round, 17000, random)).toBe(one);
  const waiting = skipMostLikely(one, one.round, 17000, random);
  expect(waiting.phase).toBe('writing');
  const next = skipMostLikely(waiting, waiting.round, 17000, random);
  expect(next.round).toBe(2);
  expect(next.results).toEqual([]);
  expect(next.votes).toEqual([]);
  expect(next.scores.map((p) => p.points)).toEqual([0, 0, 0]);
  expect(voteMostLikely(next, game.id, game.round, 2, 2)).toBe(next);
  const ended = endMostLikely(one);
  expect(mostLikelySummary(ended)).toBeNull();
  expect(mostLikelyGuestView(ended, 2)?.confirmedCount).toBe(0);
});

test('QMP-04: finite count uses completed questions; unlimited ends when nobody writes and the bank is exhausted', () => {
  for (const count of [5, 0] as const) {
    let game = start({ count });
    while (game.phase === 'voting') {
      const { round, id } = game;
      game = ids.reduce((state, player) => voteMostLikely(state, id, round, player, 1), game);
      game = advanceMostLikely(game, round, 1000, random);
      if (game.phase === 'writing') game = skipMostLikely(game, round, 1000, random);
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

test('QMP-05: guest history is paged only at the end, without losing the local summary', () => {
  let game = start({ resultMode: 'hidden' });
  for (let i = 0; i < 3; i++) {
    const { id, round } = game;
    game = ids.reduce((state, player) => voteMostLikely(state, id, round, player, 1), game);
    expect(mostLikelyGuestView(game, 1)?.results).toEqual([game.results[i]]);
    expect(mostLikelyGuestView(game, 1)?.scores).toBeUndefined();
    expect(mostLikelyGuestView(game, 1, 1)).toBeNull();
    game = advanceMostLikely(game, round, 1000, random);
    expect(mostLikelyGuestView(game, 1)?.results).toEqual([]);
    game = skipMostLikely(game, round, 1000, random);
  }
  const finished = endMostLikely(game);
  expect(mostLikelyGuestView(finished, 1)?.resultCount).toBe(3);
  expect(mostLikelyGuestView(finished, 1, 2)?.results).toEqual([finished.results[2]]);
  expect(mostLikelyGuestView(finished, 1, 3)).toBeNull();
  expect(mostLikelyGuestView(finished, 1, -1)).toBeNull();
  expect(mostLikelySummary(finished)?.results).toEqual(finished.results);
});

test('QMP-01: enforces room capacity and leaves room for the guest message', () => {
  const roster = Array.from({ length: MAX_MOST_LIKELY_PLAYERS + 1 }, (_, i) => ({
    id: i + 1,
    name: 'Jogador ' + (i + 1),
  }));
  const create = (list: typeof roster) =>
    createMostLikelyGame(
      'game',
      'ABCDE',
      list,
      list.map((p) => p.id),
      DEFAULT_MOST_LIKELY_CONFIG,
      bank,
    );
  expect(create(roster)).toBeNull();
  expect(create(roster.slice(1))).not.toBeNull();
  expect(create(players.map((p) => ({ ...p, name: 'é'.repeat(2000) })))).toBeNull();
});
