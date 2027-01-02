// RF-15.9.3: o tipo JSON do Drizzle não valida a estrutura que as telas leem.
import { acceptsTable, type MatchConfig } from '../domain/match';
import { validTable, owners, type ComponentState } from '../domain/table';
import { STOP_MARKS } from '../domain/stop';
import { isTimerSeconds } from '../domain/timer';
import { groupWordsPerPlayer } from '../domain/group-words';
import { canOfferQse, isQseTurnSeconds } from '../domain/quem-sou-eu';
import { FORBIDDEN_TURN_OPTIONS, WORD_OUTCOMES } from '../domain/palavra-proibida';
import { isTop5Order, isTop5Seconds, TOP5_BONUSES, TOP5_RECIPIENTS } from '../domain/meu-top-5';
import { ORDER_VIEWS } from '../domain/turns';
import { isSecretOrderRound } from '../domain/ordem-secreta';
import {
  MOST_LIKELY_COUNTS,
  MOST_LIKELY_PHASES,
  MOST_LIKELY_TIMERS,
} from '../domain/quem-e-mais-provavel';

type Check = (value: unknown) => boolean;
type Row = Record<string, unknown>;

export function isPlainObject(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const bool: Check = (value) => typeof value === 'boolean';
const num: Check = (value) => typeof value === 'number' && Number.isFinite(value);
const int = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value);
const str: Check = (value) => typeof value === 'string';
const oneOf =
  (...values: unknown[]): Check =>
  (value) =>
    values.includes(value);
const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);
const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value);
const array =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);
const record =
  (check: Check): Check =>
  (value) =>
    isPlainObject(value) && Object.values(value).every(check);
const shape =
  (fields: Record<string, Check>): Check =>
  (value) =>
    isPlainObject(value) && Object.entries(fields).every(([key, check]) => check(value[key]));

const ints = array(int);
const strings = array(str);
const mostLikelyResult: Check = (v) =>
  isPlainObject(v) &&
  shape({ round: int, question: str, leaders: ints })(v) &&
  (v.mode === 'hidden'
    ? v.totals === undefined && v.scorers === undefined
    : v.mode === 'open' && array(shape({ id: int, votes: int }))(v.totals) && ints(v.scorers));
const mostLikelyGame: Check = (v) =>
  isPlainObject(v) &&
  shape({
    id: str,
    roomCode: str,
    players: array(shape({ id: int, name: str, cor: optional(int) })),
    config: shape({
      count: oneOf(...MOST_LIKELY_COUNTS),
      resultMode: oneOf('open', 'hidden'),
      seconds: oneOf(...MOST_LIKELY_TIMERS),
    }),
    bank: strings,
    contributions: strings,
    pendingContributionAuthors: optional(record(int)),
    used: strings,
    phase: oneOf(...MOST_LIKELY_PHASES),
    round: int,
    question: str,
    deadline: nullable(num),
    votes: array(shape({ voter: int, choice: int })),
    results: array(mostLikelyResult),
    scores: array(shape({ id: int, points: int })),
  })(v) &&
  (v.phase === 'voting' || (v.votes as unknown[]).length === 0) &&
  (v.results as Row[]).every((result) => result.mode === (v.config as Row).resultMode);
const teams = array(ints);
const namedPlayer = shape({ playerId: int, name: str });
const alert = shape({ vibrate: bool, sound: bool });
const order = oneOf('list', 'shuffle');
const turnUnit = oneOf('player', 'team', 'teamRotation', 'none');
const winEnd: Check = (value) => {
  if (!isPlainObject(value)) return false;
  switch (value.type) {
    case 'score':
      return num(value.target);
    case 'rounds':
      return int(value.count);
    case 'manual':
      return true;
    default:
      return false;
  }
};

const stopGame = shape({
  config: shape({
    categories: strings,
    seconds: nullable(isTimerSeconds),
    rounds: nullable(int),
    hardLetters: bool,
    sound: optional(bool),
  }),
  used: strings,
  round: nullable(
    shape({
      letter: str,
      phase: oneOf('writing', 'scoring'),
      leftMs: nullable(num),
      category: int,
      marks: array(record(oneOf(...STOP_MARKS))),
      answers: optional(record(strings)),
      pending: optional(array(int)),
      stoppedBy: optional(nullable(int)),
      endsAt: optional(nullable(num)),
    }),
  ),
  oneDevice: optional(bool),
});

const top5Order: Check = (value) => Array.isArray(value) && isTop5Order(value);
const top5Phase: Check = (value) => {
  if (!isPlainObject(value)) return false;
  switch (value.kind) {
    case 'writing':
      return record(strings)(value.lists);
    case 'guessing':
      return (
        nullable(top5Order)(value.ranking) &&
        record(top5Order)(value.guesses) &&
        nullable(num)(value.endsAt)
      );
    case 'reveal':
      return (
        top5Order(value.ranking) && record(top5Order)(value.guesses) && record(int)(value.points)
      );
    case 'skipped':
      return true;
    default:
      return false;
  }
};
const top5Game = shape({
  config: shape({
    theme: str,
    seconds: isTop5Seconds,
    bonus: oneOf(...TOP5_BONUSES),
    recipient: optional(oneOf(...TOP5_RECIPIENTS)),
  }),
  circle: optional(ints),
  deals: array(shape({ playerId: int, authorId: int, items: strings })),
  turn: int,
  phase: top5Phase,
});

const rolesConfig = shape({
  roles: array(shape({ name: str, count: (value) => int(value) && value >= 1 })),
  rest: str,
});
const rolesState: Check = (value) =>
  shape({
    config: rolesConfig,
    players: array(shape({ id: int, name: str, role: str })),
    seen: (seen) => int(seen) && seen >= 0 && seen <= ((value as Row).players as unknown[]).length,
    seenIds: optional(
      (ids) =>
        array(int)(ids) &&
        new Set(ids as number[]).size === (value as Row).seen &&
        (ids as number[]).length === (value as Row).seen,
    ),
    deal: optional(int),
    oneDevice: optional(bool),
    revealed: bool,
  })(value);

const matchFields = shape({
  table: optional(validTable),
  turnUnit,
  rules: shape({ reverse: bool, skip: bool, eliminate: bool }),
  scoring: shape({
    by: oneOf('player', 'team'),
    allowNegative: bool,
    win: shape({ winner: oneOf('highest', 'lowest'), end: winEnd }),
    tie: oneOf('draw', 'manual'),
  }),
  timer: optional(shape({ seconds: int, onExpire: oneOf('alert', 'pass'), alert })),
  shortcuts: optional(strings),
  groupWords: optional((value) => groupWordsPerPlayer(value) !== undefined),
  orderView: optional(oneOf(...ORDER_VIEWS)),
  hitPoints: optional(int),
  offerCloseRound: optional(bool),
  adjustOnClose: optional(bool),
});

const matchConfig: Check = (value) => matchFields(value) && acceptsTable(value as MatchConfig);

const forbiddenGame = shape({
  config: shape({
    groupWords: optional((value) => groupWordsPerPlayer(value) !== undefined),
    category: nullable(str),
    turnSeconds: oneOf(...FORBIDDEN_TURN_OPTIONS),
    rounds: int,
    // `true` e `false` vêm de partidas anteriores à escolha dos pontos (PRO-01.4).
    penalty: (value) => int(value) || bool(value),
    solo: optional(bool),
    hideFromOthers: optional(bool),
    alert: optional(alert),
    mime: optional(shape({ oneWord: bool, target: nullable(int) })),
  }),
  turn: nullable(
    shape({
      word: shape({ text: str, forbidden: strings }),
      results: array(shape({ text: str, outcome: oneOf(...WORD_OUTCOMES), by: optional(int) })),
      leftMs: num,
      over: bool,
      endedByHit: optional(bool),
    }),
  ),
  bank: optional(
    array(
      shape({
        text: str,
        forbidden: strings,
        team: optional(int),
        author: optional(int),
        used: bool,
      }),
    ),
  ),
  oneDevice: optional(bool),
});

const values = record(record(int));
const tableState = shape({
  players: ints,
  eliminated: strings,
  values,
  start: values,
  rounds: array(shape({ values, changes: values, eliminated: strings })),
});
function consistentTable(value: unknown) {
  if (!isPlainObject(value) || !isPlainObject(value.config)) return false;
  const t = value.config.table;
  if (t === undefined) return value.table === undefined;
  if (!validTable(t) || !tableState(value.table)) return false;
  const state = value.table as ComponentState;
  const teams = Array.isArray(value.teams) ? value.teams.length : 0;
  return t.components.every(
    (c) =>
      c.kind === 'input' ||
      [state.start, state.values].every(
        (row) =>
          isPlainObject(row[c.id]) &&
          owners(c.scope, { ...state, eliminated: [] }, teams).every(
            (k) => Number.isInteger(row[c.id][k]) && row[c.id][k] >= c.min && row[c.id][k] <= c.max,
          ),
      ),
  );
}
const coreFields = shape({
  config: matchConfig,
  turns: shape({
    unit: turnUnit,
    order: ints,
    current: int,
    direction: oneOf(1, -1),
    eliminated: ints,
    members: teams,
    memberIndex: ints,
    turnNumber: int,
  }),
  score: shape({
    competitors: strings,
    rounds: array(record(num)),
    initial: record(num),
    frozen: strings,
  }),
  status: oneOf('playing', 'finished'),
  result: nullable(shape({ winners: strings, draw: bool, stopped: optional(bool) })),
  dismissedVictory: nullable(strings),
  departed: optional(record(str)),
  stop: optional(stopGame),
  top5: optional(top5Game),
  teams: optional(teams),
  roundStartTurn: optional(int),
  proibida: optional(forbiddenGame),
});

const matchCore: Check = (value) => coreFields(value) && consistentTable(value);
const matchState: Check = (value) =>
  matchCore(value) &&
  shape({
    undo: nullable(
      shape({
        action: oneOf(
          'counter',
          'points',
          'closeRound',
          'pass',
          'skip',
          'reverse',
          'eliminate',
          'shuffle',
          'finish',
        ),
        previous: matchCore,
      }),
    ),
  })(value);

const impostorConfig = shape({
  wordSource: oneOf('master', 'players', 'dictionary'),
  masterId: optional(nullable(int)),
  dictionaryCategory: optional(nullable(str)),
  length: oneOf('single', 'multi', 'dynamic'),
  impostorCount: int,
  impostorGetsHint: bool,
  impostorCanGuess: bool,
  voting: oneOf('open', 'closed'),
  timer: shape({ enabled: bool, seconds: int }),
  points: shape({ innocents: num, impostors: num }),
  wordList: optional(bool),
  oneDevice: optional(bool),
});

const impostorState: Check = (value) =>
  shape({
    config: impostorConfig,
    participants: ints,
    word: shape({ text: str, hint: str, authorId: nullable(int) }),
    impostors: ints,
    phase: oneOf('distribution', 'round', 'voting', 'guess', 'finished'),
    revealed: int,
    seen: optional(ints),
    round: int,
    eliminated: ints,
    guessingId: nullable(int),
    pendingGuess: optional(shape({ playerId: int, text: nullable(str) })),
    starterId: nullable(int),
    notice: nullable(
      shape({ via: oneOf('vote', 'guess'), playerId: nullable(int), wasImpostor: bool }),
    ),
    result: nullable(
      shape({ winner: oneOf('impostors', 'innocents'), reason: str, guesserId: optional(int) }),
    ),
    names: optional(record(str)),
    ballots: optional(nullable(record(int))),
    previous: optional(nullable(impostorState)),
    timer: optional(nullable(shape({ round: int, leftMs: num }))),
    wordList: optional(nullable(shape({ category: str, words: strings }))),
  })(value);

const fodinhaMode = oneOf('manual', 'automatic');
const fodinhaState = shape({
  mode: optional(fodinhaMode),
  waiting: optional(ints),
  initialLives: int,
  round: int,
  players: record(shape({ lives: int, bet: int, roundStartLives: int })),
  rounds: array(
    shape({
      number: int,
      results: array(
        shape({ playerId: int, name: str, bet: int, livesDelta: int, roundsMade: optional(int) }),
      ),
    }),
  ),
});

const qseShape = shape({
  players: array(shape({ id: int, name: str })),
  source: oneOf('dicionario', 'jogadores'),
  turnSeconds: isQseTurnSeconds,
  phase: oneOf('escrever', 'distribuir', 'jogo', 'fim'),
  characters: record(str),
  guessed: ints,
  moves: int,
  finish: optional(oneOf('ultimo', 'podio')),
  oneDevice: optional(bool),
  round: optional(int),
  times: optional(record(num)),
  guessedRounds: optional(record(int)),
  showWritten: optional(bool),
});

const qseState: Check = (value) => {
  if (!isPlainObject(value)) return false;
  const { players, step, turn } = value;
  return (
    Array.isArray(players) &&
    canOfferQse(players.length) &&
    int(step) &&
    step >= 0 &&
    step < players.length &&
    int(turn) &&
    turn >= 0 &&
    turn < players.length &&
    qseShape(value) &&
    validQseAssignment(value.assignment, players)
  );
};

function validQseAssignment(assignment: unknown, players: unknown[]): boolean {
  if (assignment === undefined) return true;
  if (
    !isPlainObject(assignment) ||
    !oneOf('hidden', 'random')(assignment.mode) ||
    !Array.isArray(assignment.circle)
  ) {
    return false;
  }
  const circle = new Set<unknown>(assignment.circle);
  return (
    assignment.circle.length === players.length &&
    circle.size === players.length &&
    players.every((player) => isPlainObject(player) && circle.has(player.id))
  );
}

const presetConfig: Check = (value) => {
  if (!isPlainObject(value) || !order(value.order)) return false;
  const weights = shape({ wins: num, position: num, points: num });
  if (Object.hasOwn(value, 'impostor')) {
    // O preset de Local secreto gravado pela migração 0020 só tem ordem e Impostor.
    return (
      impostorConfig(value.impostor) &&
      optional(matchConfig)(value.match) &&
      optional(weights)(value.weights) &&
      value.fodinha === undefined
    );
  }
  return (
    matchConfig(value.match) &&
    weights(value.weights) &&
    optional(shape({ initialLives: int, mode: fodinhaMode }))(value.fodinha)
  );
};

const timeControl = shape({ baseSeconds: int, incrementSeconds: int });
const phrase = shape({ authorId: int, text: str });
const phraseVote = shape({ voterId: int, option: int });
const phrasePlayers = array(shape({ id: int, name: str }));
const phrasePearls = array(
  shape({
    turnId: int,
    turnName: str,
    authorId: int,
    authorName: str,
    text: str,
    votes: int,
    elapsedMs: num,
    guessed: bool,
  }),
);
const phrasePhase: Check = (value) => {
  if (!isPlainObject(value)) return false;
  switch (value.kind) {
    case 'writing':
      return array(phrase)(value.phrases);
    case 'voting':
      return array(phrase)(value.phrases) && array(phraseVote)(value.votes);
    case 'guessing':
    case 'reveal':
      return (
        phrase(value.phrase) &&
        int(value.votes) &&
        num(value.startedAt) &&
        (value.kind === 'guessing' || (bool(value.guessed) && num(value.endedAt)))
      );
    case 'round-end':
      return true;
    default:
      return false;
  }
};

const validators: Readonly<Record<string, Readonly<Record<string, Check>>>> = {
  team_draw_settings: {
    constraints: shape({ fixed: record(int), together: teams, apart: teams }),
    manualAssignment: record(int),
  },
  team_draws: { teamStrengths: array(num) },
  custom_dice: { faces: strings },
  dice_selections: { counts: record(int) },
  dice_rolls: {
    groups: array(
      shape({ label: str, values: strings, summable: bool, playerIds: optional(ints) }),
    ),
  },
  sessions: { freeMatch: shape({ match: matchConfig, order }) },
  presets: {
    config: presetConfig,
  },
  matches: { state: matchState },
  impostor_settings: { config: impostorConfig, nextConfig: impostorConfig },
  impostor_games: { state: impostorState },
  external_results: { teams: array(array(namedPlayer)) },
  counter_types: {
    entries: array(
      shape({
        id: str,
        label: str,
        value: num,
        playerId: optional(int),
        members: optional(strings),
        memberIds: optional(array(nullable(int))),
      }),
    ),
  },
  timer_states: {
    settings: shape({
      mode: oneOf('turn', 'player', 'team', 'chess'),
      seconds: int,
      alert,
      playerOrder: optional(order),
      resetOnPass: optional(bool),
      chess: optional(timeControl),
    }),
    clock: shape({
      players: array(
        shape({ id: int, name: str, members: optional(array(shape({ id: int, name: str }))) }),
      ),
      remainingMs: array(num),
      current: int,
      runningSince: nullable(num),
      expired: ints,
      started: bool,
      totalMs: num,
      resetOnPass: optional(bool),
      kind: optional(oneOf('team')),
    }),
    chessClock: shape({
      control: timeControl,
      remainingMs: array(num),
      current: oneOf(0, 1, null),
      runningSince: nullable(num),
      flagged: oneOf(0, 1, null),
      moves: ints,
    }),
  },
  wheel_lists: { options: strings },
  wheel_states: { removed: strings },
  fodinha_games: { state: fodinhaState, previous: fodinhaState },
  fodinha_results: { lives: array(shape({ playerId: int, name: str, lives: int })) },
  dictionary_words: { forbidden: strings },
  character_lists: {
    entries: array(shape({ name: str, level: nullable(num), characters: strings })),
  },
  character_draw_settings: { excluded: ints },
  character_draws: {
    results: array(
      shape({ playerId: int, name: str, character: str, teamIndex: nullable(int), repeated: bool }),
    ),
  },
  qse_games: { state: qseState, previous: qseState },
  qse_results: {
    placement: array(shape({ playerId: int, name: str, character: str, position: nullable(int) })),
  },
  phrase_games: {
    state: shape({
      players: phrasePlayers,
      hostId: int,
      turn: int,
      leftovers: record(array(phrase)),
      phase: phrasePhase,
      pearls: optional(phrasePearls),
    }),
  },
  phrase_results: { players: phrasePlayers, pearls: phrasePearls },
  most_likely_games: { state: mostLikelyGame },
  role_lists: { config: rolesConfig },
  role_games: { state: rolesState },
  secret_order_rounds: { state: isSecretOrderRound },
};

export function hasBackupJsonValidator(table: string, key: string): boolean {
  return Object.hasOwn(validators[table] ?? {}, key);
}

export function isValidBackupJson(table: string, key: string, value: unknown): boolean {
  return validators[table]?.[key]?.(value) ?? false;
}
