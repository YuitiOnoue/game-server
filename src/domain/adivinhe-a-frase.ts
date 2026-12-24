import { shuffle, type Random } from './random';

export const ADIVINHE_A_FRASE = 'Adivinhe a frase';
export const MIN_PHRASE_PLAYERS = 3;
export const MAX_PHRASE_LENGTH = 160;
export const PHRASE_REVEAL_MS = 5_000;

export type PhrasePlayer = { id: number; name: string };
type Phrase = { authorId: number; text: string };
type Vote = { voterId: number; option: number };
type Guess = { phrase: Phrase; votes: number; startedAt: number };

/** FRA-05: frase que saiu numa vez, com o que aparece em "Pérolas da partida". */
export type PhrasePearl = {
  turnId: number;
  turnName: string;
  authorId: number;
  authorName: string;
  text: string;
  /** 0 quando a sobra única foi usada direto, sem votação (FRA-04.2). */
  votes: number;
  /** Tempo até o "Acertou" ou o "Desistir". */
  elapsedMs: number;
  guessed: boolean;
};

export type PhrasePhase =
  | { kind: 'writing'; phrases: Phrase[] }
  | { kind: 'voting'; phrases: Phrase[]; votes: Vote[] }
  | ({ kind: 'guessing' } & Guess)
  | ({ kind: 'reveal'; guessed: boolean; endedAt: number } & Guess)
  | { kind: 'round-end' };

export type PhraseGame = {
  players: PhrasePlayer[];
  hostId: number;
  /** Índice da vez desde o início, inclusive entre rodadas. */
  turn: number;
  leftovers: Record<number, Phrase[]>;
  phase: PhrasePhase;
  /** Frases já reveladas, na ordem das vezes (FRA-05). Falta em partidas de versões antigas. */
  pearls?: PhrasePearl[];
};

export type PhrasePlayerAction =
  | { kind: 'write'; text: string }
  | { kind: 'vote'; option: number }
  /** `delayMs`: quanto a resposta esperou o host voltar (RF-14.9). Não conta no tempo da vez. */
  | { kind: 'answer'; guessed: boolean; delayMs?: number };

export type PhraseAction =
  PhrasePlayerAction | { kind: 'advance' } | { kind: 'next-round'; reuse: boolean };

/** FRA-01.2: a ordem dos participantes é a ordem dos jogadores na sessão. */
export function createPhraseGame(players: PhrasePlayer[], hostId: number): PhraseGame | null {
  const ids = new Set(players.map(({ id }) => id));
  if (ids.size < MIN_PHRASE_PLAYERS || ids.size !== players.length || !ids.has(hostId)) return null;
  return { players, hostId, turn: 0, leftovers: {}, phase: { kind: 'writing', phrases: [] } };
}

export function phrasePlayerOnTurn(game: PhraseGame): PhrasePlayer {
  return game.players[game.turn % game.players.length];
}

export function cleanPhrase(raw: string): string | null {
  const text = raw.trim().replace(/\s+/g, ' ');
  if (!text || text.length > MAX_PHRASE_LENGTH || /[\p{Cc}\p{Cs}]/u.test(text)) return null;
  return text;
}

function startGuess(
  game: PhraseGame,
  phrases: Phrase[],
  option: number,
  votes: number,
  now: number,
): PhraseGame {
  const player = phrasePlayerOnTurn(game);
  return {
    ...game,
    leftovers: { ...game.leftovers, [player.id]: phrases.filter((_, index) => index !== option) },
    phase: { kind: 'guessing', phrase: phrases[option], votes, startedAt: now },
  };
}

function startTurn(game: PhraseGame, now: number, random: Random): PhraseGame {
  const phrases = game.leftovers[phrasePlayerOnTurn(game).id] ?? [];
  if (phrases.length === 1) return startGuess(game, phrases, 0, 0, now);
  return {
    ...game,
    phase: phrases.length
      ? { kind: 'voting', phrases: shuffle(phrases, random), votes: [] }
      : { kind: 'writing', phrases: [] },
  };
}

/** FRA-02 a FRA-04: aceita uma jogada apenas na vez e na fase em que ela foi enviada. */
export function playPhraseGame(
  game: PhraseGame,
  playerId: number,
  turn: number,
  action: PhraseAction,
  now: number,
  random: Random = Math.random,
): PhraseGame {
  if (turn !== game.turn || !game.players.some(({ id }) => id === playerId)) return game;
  const { phase } = game;
  const isHost = playerId === game.hostId;

  if (action.kind === 'advance') {
    if (!isHost || phase.kind !== 'reveal' || now < phase.endedAt + PHRASE_REVEAL_MS) return game;
    if ((turn + 1) % game.players.length === 0) return { ...game, phase: { kind: 'round-end' } };
    return startTurn({ ...game, turn: turn + 1 }, now, random);
  }
  if (action.kind === 'next-round') {
    if (!isHost || phase.kind !== 'round-end') return game;
    return startTurn(
      { ...game, turn: turn + 1, leftovers: action.reuse ? game.leftovers : {} },
      now,
      random,
    );
  }

  const onTurn = playerId === phrasePlayerOnTurn(game).id;
  if (action.kind === 'answer') {
    // FRA-03.2: só quem adivinha desiste, e só quem dá as dicas marca o acerto.
    if (phase.kind !== 'guessing' || action.guessed === onTurn) return game;
    const guess = {
      ...phase,
      startedAt: Math.min(now, phase.startedAt + (action.delayMs ?? 0)),
    };
    return {
      ...game,
      phase: { ...guess, kind: 'reveal', guessed: action.guessed, endedAt: now },
      pearls: [...(game.pearls ?? []), pearlOf(game, guess, action.guessed, now)],
    };
  }

  if (onTurn) return game;

  if (action.kind === 'write' && phase.kind === 'writing') {
    const text = cleanPhrase(action.text);
    if (!text || phase.phrases.some(({ authorId }) => authorId === playerId)) return game;
    const phrases = [...phase.phrases, { authorId: playerId, text }];
    return {
      ...game,
      phase:
        phrases.length === game.players.length - 1
          ? { kind: 'voting', phrases: shuffle(phrases, random), votes: [] }
          : { kind: 'writing', phrases },
    };
  }

  if (action.kind === 'vote' && phase.kind === 'voting') {
    const option = phase.phrases[action.option];
    if (
      !option ||
      option.authorId === playerId ||
      phase.votes.some((v) => v.voterId === playerId)
    ) {
      return game;
    }
    const votes = [...phase.votes, { voterId: playerId, option: action.option }];
    if (votes.length < game.players.length - 1) return { ...game, phase: { ...phase, votes } };

    const totals = phase.phrases.map((_, index) => votes.filter((v) => v.option === index).length);
    const max = Math.max(...totals);
    const tied = totals.flatMap((count, index) => (count === max ? [index] : []));
    const winner = tied.length === 1 ? tied[0] : tied[Math.floor(random() * tied.length)];
    return startGuess(game, phase.phrases, winner, max, now);
  }
  return game;
}

function pearlOf(game: PhraseGame, guess: Guess, guessed: boolean, now: number): PhrasePearl {
  const onTurn = phrasePlayerOnTurn(game);
  const { authorId, text } = guess.phrase;
  return {
    turnId: onTurn.id,
    turnName: onTurn.name,
    authorId,
    authorName: game.players.find(({ id }) => id === authorId)?.name ?? '',
    text,
    votes: guess.votes,
    elapsedMs: Math.max(0, now - guess.startedAt),
    guessed,
  };
}

/**
 * FRA-05.2: acertos mais rápido e mais demorado; no empate, o primeiro. Com um acerto só,
 * não há o mais demorado.
 */
export function pearlHighlights(pearls: readonly PhrasePearl[]): {
  fastest: PhrasePearl | null;
  slowest: PhrasePearl | null;
} {
  const hits = pearls.filter(({ guessed }) => guessed);
  if (hits.length === 0) return { fastest: null, slowest: null };
  const pick = (better: (a: number, b: number) => boolean) =>
    hits.reduce((best, pearl) => (better(pearl.elapsedMs, best.elapsedMs) ? pearl : best));
  return {
    fastest: pick((a, b) => a < b),
    slowest: hits.length > 1 ? pick((a, b) => a > b) : null,
  };
}
