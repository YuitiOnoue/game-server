import { MAX_CONVIDADOS, bytesUtf8 } from './online/protocolo';
import { shuffle, type Random } from './random';

export const MOST_LIKELY = 'Quem é mais provável?';
export const MIN_MOST_LIKELY_PLAYERS = 3;
export const MAX_MOST_LIKELY_PLAYERS = MAX_CONVIDADOS + 1;
/** Folga para resultado, placar e envelope da sala (RF-14.13). */
const MAX_MOST_LIKELY_ROSTER_BYTES = 8 * 1024;
export const MAX_MOST_LIKELY_QUESTION_LENGTH = 200;
export const MAX_MOST_LIKELY_PENDING_PER_PLAYER = 5;
export const MOST_LIKELY_COUNTS = [5, 10, 15, 20, 0] as const;
export const MOST_LIKELY_TIMERS = [0, 15, 30, 60, 90] as const;
/** 'writing': everyone owes a question; the round is still the last one drawn (0 at the start). */
export const MOST_LIKELY_PHASES = ['writing', 'voting', 'result', 'finished'] as const;

export type MostLikelyPlayer = { id: number; name: string; cor?: number };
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
type MostLikelyDetails =
  { mode: 'open'; totals: { id: number; votes: number }[]; scorers: number[] } | { mode: 'hidden' };
export type MostLikelyResult = MostLikelyLeaders & MostLikelyDetails;
type Score = { id: number; points: number };

export type MostLikelyGame = {
  id: string;
  roomCode: string;
  players: MostLikelyPlayer[];
  config: MostLikelyConfig;
  bank: string[];
  /** Contributions remain available for selective saving at the end. */
  contributions: string[];
  /** Private host state. The author is only needed while the question is pending. */
  pendingContributionAuthors?: Record<string, number>;
  used: string[];
  phase: (typeof MOST_LIKELY_PHASES)[number];
  round: number;
  question: string;
  deadline: number | null;
  votes: Vote[];
  results: MostLikelyResult[];
  scores: Score[];
};

const PREFIX_PATTERN =
  /^quem [eé] (?:o |a |a pessoa )?mais prov[aá]vel(?:[:,]? (de|que)(?:[:,]? |[:,]?$)|$)/i;

/** QMP-02: accept either the full question or its editable completion. */
export function cleanMostLikelyQuestion(raw: string): string | null {
  const normalized = raw
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[ .!?…]+$/, '');
  const prefix = PREFIX_PATTERN.exec(normalized);
  const content = normalized.slice(prefix?.[0].length ?? 0);
  if (!/[\p{L}\p{N}]/u.test(content)) return null;
  const completion = content.replace(/^\p{Lu}+(?=\P{L}|$)|^\p{Lu}/u, (word) =>
    word.toLocaleLowerCase('pt-BR'),
  );
  const connector = prefix?.[1]?.toLowerCase() ?? 'de';
  const question = `Quem é mais provável ${connector} ${completion}?`;
  return question.length <= MAX_MOST_LIKELY_QUESTION_LENGTH ? question : null;
}

/** QMP-02: only the ending, as typed after "Quem é mais provável de…". Questions with "que" stay whole. */
export function mostLikelyCompletion(question: string): string {
  return question.replace(/^Quem é mais provável de (.+)\?$/, '$1');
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
  return { ...game, phase: 'finished', votes: [], deadline: null, pendingContributionAuthors: {} };
}

/** QMP-02: when every written question has been drawn, everyone writes again. */
function nextQuestion(game: MostLikelyGame, now: number, random: Random): MostLikelyGame {
  if (game.config.count !== 0 && game.results.length >= game.config.count) return finish(game);
  return unusedQuestions(game, game.contributions).length
    ? drawQuestion(game, now, random)
    : {
        ...game,
        phase: 'writing',
        question: '',
        votes: [],
        deadline: null,
        pendingContributionAuthors: {},
      };
}

/** QMP-02: the bank is only drawn when the host moves on and nobody has written. */
function drawQuestion(game: MostLikelyGame, now: number, random: Random): MostLikelyGame {
  const written = unusedQuestions(game, game.contributions);
  const pool = written.length ? written : unusedQuestions(game, game.bank);
  if (!pool.length) return finish(game);
  const question = pool[Math.floor(random() * pool.length)];
  const pendingContributionAuthors = { ...game.pendingContributionAuthors };
  delete pendingContributionAuthors[mostLikelyQuestionKey(question)];
  return {
    ...game,
    phase: 'voting',
    question,
    round: game.round + 1,
    used: [...game.used, question],
    pendingContributionAuthors,
    votes: [],
    deadline: game.config.seconds ? now + game.config.seconds * 1000 : null,
  };
}

/** QMP-02: players who already wrote in this writing phase, which starts with an empty queue. */
function writers(game: MostLikelyGame): Set<number> {
  return new Set(Object.values(game.pendingContributionAuthors ?? {}));
}

function validParticipant(id: number, connectedIds: readonly number[]): boolean {
  return Number.isSafeInteger(id) && id > 0 && connectedIds.includes(id);
}

/** Only the public fields, whatever else the caller's row has. */
function publicPlayer({ id, name, cor }: MostLikelyPlayer): MostLikelyPlayer {
  return { id, name, ...(cor !== undefined && { cor }) };
}

/** QMP-01: one distinct connected participant per device; the host validates connections. */
export function createMostLikelyGame(
  id: string,
  roomCode: string,
  players: readonly MostLikelyPlayer[],
  connectedIds: readonly number[],
  config: MostLikelyConfig,
  questions: readonly string[],
): MostLikelyGame | null {
  const bank = uniqueMostLikelyQuestions(questions);
  const roster = players.map(publicPlayer);
  const rosterBytes = bytesUtf8(JSON.stringify(roster));
  if (
    !id ||
    id.length > 128 ||
    !roomCode ||
    players.length < MIN_MOST_LIKELY_PLAYERS ||
    players.length > MAX_MOST_LIKELY_PLAYERS ||
    rosterBytes > MAX_MOST_LIKELY_ROSTER_BYTES ||
    new Set(players.map((p) => p.id)).size !== players.length ||
    players.some((p) => !validParticipant(p.id, connectedIds)) ||
    !MOST_LIKELY_COUNTS.includes(config.count) ||
    !MOST_LIKELY_TIMERS.includes(config.seconds) ||
    (config.resultMode !== 'open' && config.resultMode !== 'hidden') ||
    !bank.length
  ) {
    return null;
  }
  return {
    id,
    roomCode,
    players: roster,
    config: { ...config },
    bank,
    contributions: [],
    used: [],
    phase: 'writing',
    round: 0,
    question: '',
    deadline: null,
    votes: [],
    results: [],
    scores: players.map(({ id: playerId }) => ({ id: playerId, points: 0 })),
  };
}

/**
 * QMP-02: uma pergunta por pessoa na fase de escrita, que termina quando todos enviam. Depois,
 * limita as pendentes por autor, sem expor a autoria ao grupo.
 */
export function contributeMostLikelyQuestion(
  game: MostLikelyGame,
  gameId: string,
  playerId: number,
  raw: string,
  now = Date.now(),
  random: Random = Math.random,
): MostLikelyGame {
  const participant = game.players.some((p) => p.id === playerId);
  if (game.id !== gameId || game.phase === 'finished' || !participant) {
    return game;
  }
  const authors = game.pendingContributionAuthors ?? {};
  const pending = Object.values(authors).filter((author) => author === playerId).length;
  const limit = game.phase === 'writing' ? 1 : MAX_MOST_LIKELY_PENDING_PER_PLAYER;
  if (pending >= limit) return game;
  const question = cleanMostLikelyQuestion(raw);
  if (!question) return game;
  const key = mostLikelyQuestionKey(question);
  if ([...game.used, ...game.contributions].some((q) => mostLikelyQuestionKey(q) === key)) {
    return game;
  }
  const next = {
    ...game,
    contributions: [...game.contributions, question],
    pendingContributionAuthors: { ...authors, [key]: playerId },
  };
  return game.phase === 'writing' && writers(next).size === game.players.length
    ? drawQuestion(next, now, random)
    : next;
}

/** QMP-02: suggestions are never automatically queued or revealed as player submissions. */
export function mostLikelySuggestions(
  game: MostLikelyGame,
  random: Random = Math.random,
): string[] {
  const pending = new Set(game.contributions.map(mostLikelyQuestionKey));
  const unused = unusedQuestions(game, game.bank);
  const available = unused.filter((q) => !pending.has(mostLikelyQuestionKey(q)));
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
    ? nextQuestion(game, now, random)
    : game;
}

/** QMP-04: while writing, skipping means not waiting for whoever has not sent a question. */
export function skipMostLikely(
  game: MostLikelyGame,
  round: number,
  now: number,
  random: Random = Math.random,
): MostLikelyGame {
  if (game.round !== round || !Number.isFinite(now)) return game;
  if (game.phase === 'writing') return drawQuestion(game, now, random);
  return game.phase === 'voting' ? nextQuestion(game, now, random) : game;
}

export function endMostLikely(game: MostLikelyGame): MostLikelyGame {
  return game.phase === 'finished' ? game : finish(game);
}

function mostLikelyRemainingMs(game: MostLikelyGame, now: number): number | null {
  return game.phase === 'voting' && game.deadline !== null
    ? Math.max(0, Math.ceil(game.deadline - now))
    : null;
}

/** QMP-04: expiry informs the group but never submits votes or closes a question. */
export function mostLikelySecondsLeft(game: MostLikelyGame, now: number): number | null {
  const remainingMs = mostLikelyRemainingMs(game, now);
  return remainingMs === null ? null : Math.ceil(remainingMs / 1000);
}

/** QMP-03: shared host/guest display, history and sharing never expose hidden round details. */
function visibleResults(
  game: MostLikelyGame,
  results: readonly MostLikelyResult[] = game.results,
): MostLikelyResult[] {
  return results.map((result) => {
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

/**
 * QMP-03 e QMP-05: a tela ativa contém só o resultado atual. No fim, uma pergunta por
 * página, solicitada pelo convidado. O histórico local continua completo.
 */
export function mostLikelyGuestView(
  game: MostLikelyGame,
  playerId: number,
  page = 0,
  now = Date.now(),
) {
  if (!game.players.some((p) => p.id === playerId)) return null;
  if (!Number.isSafeInteger(page) || page < 0) return null;
  if (game.phase !== 'finished' && page !== 0) return null;
  if (page >= Math.max(1, game.results.length)) return null;
  const results =
    game.phase === 'finished'
      ? game.results.slice(page, page + 1)
      : game.phase === 'result'
        ? game.results.filter((result) => result.round === game.round)
        : [];
  const writing = game.phase === 'writing';
  const done = writing ? writers(game) : new Set(game.votes.map((v) => v.voter));
  return {
    id: game.id,
    round: game.round,
    phase: game.phase,
    players: game.players.map(publicPlayer),
    question: game.question,
    remainingMs: mostLikelyRemainingMs(game, now),
    count: game.config.count,
    resultMode: game.config.resultMode,
    /** Wrote a question or voted, depending on the phase. */
    confirmed: done.has(playerId),
    confirmedCount:
      writing || game.phase === 'voting'
        ? done.size
        : game.results.some((result) => result.round === game.round)
          ? game.players.length
          : 0,
    resultCount: game.results.length,
    resultPage: game.phase === 'finished' ? page : undefined,
    results: visibleResults(game, results),
    scores: mostLikelyVisibleScores(game),
  };
}

/** QMP-05: only a finished match may be saved or shared, with mode-safe results. */
export function mostLikelySummary(game: MostLikelyGame) {
  if (game.phase !== 'finished' || !game.results.length) return null;
  return {
    resultMode: game.config.resultMode,
    players: game.players.map(publicPlayer),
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
