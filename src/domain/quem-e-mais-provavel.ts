import { shuffle, type Random } from './random';

export const MOST_LIKELY = 'Quem é mais provável?';
export const MIN_MOST_LIKELY_PLAYERS = 3;
export const MAX_MOST_LIKELY_QUESTION_LENGTH = 200;
export const MOST_LIKELY_COUNTS = [5, 10, 15, 20, 0] as const;
export const MOST_LIKELY_TIMERS = [0, 15, 30, 60, 90] as const;

export type MostLikelyPlayer = { id: number; name: string };
export type MostLikelyConfig = {
  count: (typeof MOST_LIKELY_COUNTS)[number];
  resultMode: 'open' | 'hidden';
  seconds: (typeof MOST_LIKELY_TIMERS)[number];
};
export const DEFAULT_MOST_LIKELY_CONFIG: MostLikelyConfig = {
  count: 0,
  resultMode: 'open',
  seconds: 0,
};

type Vote = { voter: number; choice: number };
type MostLikelyLeaders = {
  round: number;
  question: string;
  leaders: number[];
};
export type MostLikelyResult = MostLikelyLeaders &
  (
    | { mode: 'open'; totals: { id: number; votes: number }[]; scorers: number[] }
    | { mode: 'hidden' }
  );
type Score = { id: number; points: number };

export type MostLikelyGame = {
  id: string;
  roomCode: string;
  players: MostLikelyPlayer[];
  config: MostLikelyConfig;
  bank: string[];
  /** Contributions remain available for selective saving at the end. */
  contributions: string[];
  used: string[];
  phase: 'voting' | 'result' | 'finished';
  round: number;
  question: string;
  deadline: number | null;
  votes: Vote[];
  results: MostLikelyResult[];
  scores: Score[];
};

const PREFIX = 'Quem é mais provável de ';
const PREFIX_PATTERN = /^quem\s+[eé]\s+mais\s+prov[aá]vel\s+de(?:\s+|$)/i;

/** QMP-02: accept either the full question or its editable completion. */
export function cleanMostLikelyQuestion(raw: string): string | null {
  const content = raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\?+$/, '')
    .trim()
    .replace(PREFIX_PATTERN, '')
    .trim();
  if (!content || !/[\p{L}\p{N}]/u.test(content)) return null;
  const question = PREFIX + content.charAt(0).toLocaleLowerCase('pt-BR') + content.slice(1) + '?';
  return question.length <= MAX_MOST_LIKELY_QUESTION_LENGTH ? question : null;
}

/** QMP-02: duplicates ignore accents, case, whitespace and punctuation. */
export function mostLikelyQuestionKey(question: string): string {
  return (cleanMostLikelyQuestion(question) ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function uniqueMostLikelyQuestions(questions: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of questions) {
    const question = cleanMostLikelyQuestion(raw);
    if (!question) continue;
    const key = mostLikelyQuestionKey(question);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(question);
  }
  return result;
}

function unusedQuestions(game: MostLikelyGame, questions: readonly string[]): string[] {
  const used = new Set(game.used.map(mostLikelyQuestionKey));
  return questions.filter((question) => !used.has(mostLikelyQuestionKey(question)));
}

function finish(game: MostLikelyGame): MostLikelyGame {
  return { ...game, phase: 'finished', votes: [], deadline: null };
}

/** QMP-02: player contributions always take precedence over the selected bank. */
function drawNext(game: MostLikelyGame, now: number, random: Random): MostLikelyGame {
  if (game.config.count !== 0 && game.results.length >= game.config.count) return finish(game);
  const priority = unusedQuestions(game, game.contributions);
  const pool = priority.length ? priority : unusedQuestions(game, game.bank);
  if (!pool.length) return finish(game);
  const question = pool[Math.floor(random() * pool.length)];
  return {
    ...game,
    phase: 'voting',
    question,
    round: game.round + 1,
    used: [...game.used, question],
    votes: [],
    deadline: game.config.seconds ? now + game.config.seconds * 1000 : null,
  };
}

/** QMP-01: one distinct connected participant per device; the host validates connections. */
export function createMostLikelyGame(
  id: string,
  roomCode: string,
  players: readonly MostLikelyPlayer[],
  connectedIds: readonly number[],
  config: MostLikelyConfig,
  questions: readonly string[],
  now: number,
  random: Random = Math.random,
): MostLikelyGame | null {
  const bank = uniqueMostLikelyQuestions(questions);
  if (
    !id ||
    !roomCode ||
    players.length < MIN_MOST_LIKELY_PLAYERS ||
    new Set(players.map((p) => p.id)).size !== players.length ||
    players.some((p) => !Number.isSafeInteger(p.id) || !connectedIds.includes(p.id)) ||
    !MOST_LIKELY_COUNTS.includes(config.count) ||
    !MOST_LIKELY_TIMERS.includes(config.seconds) ||
    (config.resultMode !== 'open' && config.resultMode !== 'hidden') ||
    !Number.isFinite(now) ||
    !bank.length
  ) {
    return null;
  }
  return drawNext(
    {
      id,
      roomCode,
      players: players.map((p) => ({ ...p })),
      config: { ...config },
      bank,
      contributions: [],
      used: [],
      phase: 'voting',
      round: 0,
      question: '',
      deadline: null,
      votes: [],
      results: [],
      scores: players.map(({ id: playerId }) => ({ id: playerId, points: 0 })),
    },
    now,
    random,
  );
}

/** QMP-02: writing is independent of voting; no author is included in the queue. */
export function contributeMostLikelyQuestion(
  game: MostLikelyGame,
  gameId: string,
  playerId: number,
  raw: string,
): MostLikelyGame {
  if (
    game.id !== gameId ||
    game.phase === 'finished' ||
    !game.players.some((p) => p.id === playerId)
  ) {
    return game;
  }
  const question = cleanMostLikelyQuestion(raw);
  if (!question) return game;
  const key = mostLikelyQuestionKey(question);
  if ([...game.used, ...game.contributions].some((q) => mostLikelyQuestionKey(q) === key)) {
    return game;
  }
  return { ...game, contributions: [...game.contributions, question] };
}

/** QMP-02: suggestions are never automatically queued or revealed as player submissions. */
export function mostLikelySuggestions(game: MostLikelyGame, random: Random = Math.random): string[] {
  const pending = new Set(game.contributions.map(mostLikelyQuestionKey));
  const available = unusedQuestions(game, game.bank).filter(
    (q) => !pending.has(mostLikelyQuestionKey(q)),
  );
  return shuffle(available, random).slice(0, 5);
}

/** QMP-03: stale, repeated, foreign and invalid votes do not change the game. */
export function voteMostLikely(
  game: MostLikelyGame,
  gameId: string,
  round: number,
  voter: number,
  choice: number,
): MostLikelyGame {
  if (
    game.id !== gameId ||
    game.phase !== 'voting' ||
    game.round !== round ||
    !game.players.some((p) => p.id === voter) ||
    !game.players.some((p) => p.id === choice) ||
    game.votes.some((v) => v.voter === voter)
  ) {
    return game;
  }
  const votes = [...game.votes, { voter, choice }];
  if (votes.length !== game.players.length) return { ...game, votes };

  const totals = game.players.map(({ id }) => ({
    id,
    votes: votes.filter((v) => v.choice === id).length,
  }));
  const highest = Math.max(...totals.map((p) => p.votes));
  const leaders = totals.filter((p) => p.votes === highest).map((p) => p.id);
  const scorers = votes.filter((v) => leaders.includes(v.choice)).map((v) => v.voter);
  const base = { round, question: game.question, leaders };
  // QMP-03: hidden rounds retain no per-round totals or scorer IDs.
  const result: MostLikelyResult =
    game.config.resultMode === 'open'
      ? { ...base, mode: 'open', totals, scorers }
      : { ...base, mode: 'hidden' };
  return {
    ...game,
    phase: 'result',
    deadline: null,
    votes: [],
    results: [...game.results, result],
    scores: game.scores.map((p) => ({ ...p, points: p.points + Number(scorers.includes(p.id)) })),
  };
}

/** QMP-04: only the host may call advance or skip, after confirmation in the UI. */
export function advanceMostLikely(
  game: MostLikelyGame,
  round: number,
  now: number,
  random: Random = Math.random,
): MostLikelyGame {
  return game.phase === 'result' && game.round === round && Number.isFinite(now)
    ? drawNext(game, now, random)
    : game;
}

export function skipMostLikely(
  game: MostLikelyGame,
  round: number,
  now: number,
  random: Random = Math.random,
): MostLikelyGame {
  return game.phase === 'voting' && game.round === round && Number.isFinite(now)
    ? drawNext(game, now, random)
    : game;
}

export function endMostLikely(game: MostLikelyGame): MostLikelyGame {
  return game.phase === 'finished' ? game : finish(game);
}

/** QMP-04: expiry informs the group but never submits votes or closes a question. */
export function mostLikelySecondsLeft(game: MostLikelyGame, now: number): number | null {
  return game.phase === 'voting' && game.deadline !== null
    ? Math.max(0, Math.ceil((game.deadline - now) / 1000))
    : null;
}

/** QMP-03: shared host/guest display, history and sharing never expose hidden round details. */
function visibleResults(game: MostLikelyGame): MostLikelyResult[] {
  return game.results.map((result) => {
    const base = {
      round: result.round,
      question: result.question,
      leaders: [...result.leaders],
    };
    return game.config.resultMode === 'open' && result.mode === 'open'
      ? {
          ...base,
          mode: 'open',
          totals: result.totals.map((total) => ({ id: total.id, votes: total.votes })),
          scorers: [...result.scorers],
        }
      : { ...base, mode: 'hidden' };
  });
}

/** QMP-03: partial scores are only visible in open mode. */
export function mostLikelyVisibleScores(game: MostLikelyGame): Score[] | undefined {
  return game.config.resultMode === 'open' || game.phase === 'finished'
    ? game.scores.map(({ id, points }) => ({ id, points }))
    : undefined;
}

/** QMP-03: explicit allowlist for a guest; never send raw votes, queue or bank. */
export function mostLikelyGuestView(game: MostLikelyGame, playerId: number) {
  if (!game.players.some((p) => p.id === playerId)) return null;
  return {
    id: game.id,
    round: game.round,
    phase: game.phase,
    players: game.players.map((p) => ({ ...p })),
    question: game.question,
    deadline: game.deadline,
    count: game.config.count,
    resultMode: game.config.resultMode,
    confirmed: game.phase === 'voting' && game.votes.some((v) => v.voter === playerId),
    confirmedCount:
      game.phase === 'voting'
        ? game.votes.length
        : game.results.some((result) => result.round === game.round)
          ? game.players.length
          : 0,
    results: visibleResults(game),
    scores: mostLikelyVisibleScores(game),
  };
}

/** QMP-05: only a finished match may be saved or shared, with mode-safe results. */
export function mostLikelySummary(game: MostLikelyGame) {
  if (game.phase !== 'finished' || !game.results.length) return null;
  return {
    resultMode: game.config.resultMode,
    players: game.players.map((p) => ({ ...p })),
    results: visibleResults(game),
    scores: game.scores.map(({ id, points }) => ({ id, points })),
  };
}

/** QMP-02: only explicitly selected contributions enter the permanent bank. */
export function saveMostLikelyContributions(
  game: MostLikelyGame,
  existing: readonly string[],
  selected: readonly string[],
): string[] {
  if (game.phase !== 'finished') return [...existing];
  const keys = new Set(selected.map(mostLikelyQuestionKey));
  return uniqueMostLikelyQuestions([
    ...existing,
    ...game.contributions.filter((q) => keys.has(mostLikelyQuestionKey(q))),
  ]);
}
