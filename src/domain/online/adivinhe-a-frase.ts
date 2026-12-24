import {
  cleanPhrase,
  pearlHighlights,
  phrasePlayerOnTurn,
  type PhraseGame,
  type PhrasePearl,
  type PhrasePlayerAction,
} from '../adivinhe-a-frase';
import { corDoLobby } from './impostor';
import { bytesUtf8 } from './protocolo';

type ColorSlots = Readonly<Partial<Record<number, number>>>;

type BallotOption = { option: number; text: string; own: boolean };

export type PhraseView = {
  tela: 'adivinhe-a-frase';
  nome: string;
  gameId: number;
  turn: number;
  round: number;
  turnName: string;
  /** RF-01.15. À parte de `cor`, que a sala preenche com a cor de quem recebe a tela. */
  turnColor?: number;
  guessing: boolean;
  phase:
    | { kind: 'writing' | 'wrote' | 'voted' | 'round-end' }
    | { kind: 'voting'; options: BallotOption[] }
    | { kind: 'guessing'; elapsedMs: number; phrase: string | null }
    | { kind: 'reveal'; elapsedMs: number; phrase: string; guessed: boolean };
};

/** FRA-02.3 e RF-14.8: só envia as informações que o jogador pode ver nesta fase. */
export function phraseView(
  gameId: number,
  game: PhraseGame,
  playerId: number,
  now: number,
  colorSlots: ColorSlots = {},
): PhraseView | null {
  const player = game.players.find(({ id }) => id === playerId);
  if (!player) return null;
  const onTurn = phrasePlayerOnTurn(game);
  const base = {
    tela: 'adivinhe-a-frase' as const,
    nome: player.name,
    gameId,
    turn: game.turn,
    round: Math.floor(game.turn / game.players.length) + 1,
    turnName: onTurn.name,
    turnColor: corDoLobby(colorSlots[onTurn.id]).cor,
    guessing: onTurn.id === playerId,
  };
  const { phase } = game;

  switch (phase.kind) {
    case 'writing':
      return {
        ...base,
        phase: {
          kind: phase.phrases.some(({ authorId }) => authorId === playerId) ? 'wrote' : 'writing',
        },
      };
    case 'voting':
      if (base.guessing || phase.votes.some(({ voterId }) => voterId === playerId)) {
        return { ...base, phase: { kind: 'voted' } };
      }
      return {
        ...base,
        phase: {
          kind: 'voting',
          options: phase.phrases.map(({ text, authorId }, index) => ({
            option: index,
            text,
            own: authorId === playerId,
          })),
        },
      };
    case 'guessing':
      return {
        ...base,
        phase: {
          kind: 'guessing',
          elapsedMs: Math.max(0, now - phase.startedAt),
          phrase: base.guessing ? null : phase.phrase.text,
        },
      };
    case 'reveal':
      return {
        ...base,
        phase: {
          kind: 'reveal',
          elapsedMs: Math.max(0, phase.endedAt - phase.startedAt),
          phrase: phase.phrase.text,
          guessed: phase.guessed,
        },
      };
    case 'round-end':
      return { ...base, phase };
  }
}

type PhraseMessage = {
  acao: 'adivinhe-a-frase';
  gameId: number;
  turn: number;
  action: PhrasePlayerAction;
};

export function phraseMessage(view: PhraseView, action: PhrasePlayerAction): PhraseMessage {
  return { acao: 'adivinhe-a-frase', gameId: view.gameId, turn: view.turn, action };
}

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const natural = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

/** FRA-02.3 e RF-14.13: o host valida os dados da mensagem antes de aplicar a regra do jogo. */
export function readPhraseMessage(data: unknown): PhraseMessage | null {
  if (
    !object(data) ||
    data.acao !== 'adivinhe-a-frase' ||
    !natural(data.gameId) ||
    !natural(data.turn)
  ) {
    return null;
  }
  const { action, gameId, turn } = data;
  if (!object(action)) return null;
  const base = { acao: 'adivinhe-a-frase' as const, gameId, turn };
  if (action.kind === 'write' && typeof action.text === 'string') {
    const text = cleanPhrase(action.text);
    return text ? { ...base, action: { kind: 'write', text } } : null;
  }
  if (action.kind === 'vote' && natural(action.option)) {
    return { ...base, action: { kind: 'vote', option: action.option } };
  }
  if (action.kind === 'answer' && typeof action.guessed === 'boolean') {
    const delay = natural(data.esperaMs) ? { delayMs: data.esperaMs } : {};
    return { ...base, action: { kind: 'answer', guessed: action.guessed, ...delay } };
  }
  return null;
}

function ballotOption(item: unknown): item is BallotOption {
  return (
    object(item) &&
    natural(item.option) &&
    typeof item.text === 'string' &&
    typeof item.own === 'boolean'
  );
}

export function readPhraseView(data: Record<string, unknown>): PhraseView | null {
  const { tela, nome, gameId, turn, round, turnName, guessing, phase } = data;
  if (
    tela !== 'adivinhe-a-frase' ||
    typeof nome !== 'string' ||
    !natural(gameId) ||
    !natural(turn) ||
    !natural(round) ||
    typeof turnName !== 'string' ||
    typeof guessing !== 'boolean' ||
    !object(phase)
  )
    return null;

  const base = {
    tela,
    nome,
    gameId,
    turn,
    round,
    turnName,
    turnColor: corDoLobby(data.turnColor).cor,
    guessing,
  } as const;
  const { kind } = phase;
  if (kind === 'writing' || kind === 'wrote' || kind === 'voted' || kind === 'round-end') {
    return { ...base, phase: { kind } };
  }
  if (
    kind === 'voting' &&
    !guessing &&
    Array.isArray(phase.options) &&
    phase.options.every(ballotOption)
  ) {
    return { ...base, phase: { kind, options: phase.options } };
  }
  if (kind === 'guessing' && natural(phase.elapsedMs)) {
    const phrase = guessing ? null : phase.phrase;
    if (typeof phrase === 'string' || (guessing && phrase === null)) {
      return { ...base, phase: { kind, phrase, elapsedMs: phase.elapsedMs } };
    }
  }
  if (
    kind === 'reveal' &&
    typeof phase.phrase === 'string' &&
    natural(phase.elapsedMs) &&
    typeof phase.guessed === 'boolean'
  ) {
    return {
      ...base,
      phase: { kind, phrase: phase.phrase, elapsedMs: phase.elapsedMs, guessed: phase.guessed },
    };
  }
  return null;
}

type PearlPlayer = { name: string; cor?: number };
type PearlHighlight = { player: PearlPlayer; elapsedMs: number };
export type PearlView = {
  turn: PearlPlayer;
  author: PearlPlayer;
  text: string;
  votes: number;
  elapsedMs: number;
  guessed: boolean;
};

/** FRA-05: "Pérolas da partida", igual no host e nos convidados. */
export type PearlsView = {
  tela: 'adivinhe-a-frase-perolas';
  fastest: PearlHighlight | null;
  slowest: PearlHighlight | null;
  pearls: PearlView[];
  /** Frases do começo que não couberam na mensagem da sala. */
  omitted: number;
  /** Entre as omitidas, as que ainda entram na imagem de compartilhar (FRA-05.4). */
  topOmitted?: PearlView[];
};

/** Máximo de frases na imagem. Com frases longas, a moldura mostra menos (`ResultImage`). */
export const MAX_IMAGE_PEARLS = 5;

/** Folga sob o MAX_BYTES_HOST do protocolo, para o envelope da mensagem. */
export const MAX_PEARLS_BYTES = 14 * 1024;

export function pearlsView(pearls: readonly PhrasePearl[], colorSlots: ColorSlots): PearlsView {
  const player = (id: number, name: string): PearlPlayer => ({
    name,
    ...corDoLobby(colorSlots[id]),
  });
  const highlight = (pearl: PhrasePearl | null): PearlHighlight | null =>
    pearl && { player: player(pearl.turnId, pearl.turnName), elapsedMs: pearl.elapsedMs };
  const { fastest, slowest } = pearlHighlights(pearls);
  return {
    tela: 'adivinhe-a-frase-perolas',
    fastest: highlight(fastest),
    slowest: highlight(slowest),
    pearls: pearls.map((pearl) => ({
      turn: player(pearl.turnId, pearl.turnName),
      author: player(pearl.authorId, pearl.authorName),
      text: pearl.text,
      votes: pearl.votes,
      elapsedMs: pearl.elapsedMs,
      guessed: pearl.guessed,
    })),
    omitted: 0,
  };
}

/** As mais votadas primeiro; no empate, a ordem da partida. */
export function topPearls(pearls: readonly PearlView[]): PearlView[] {
  return [...pearls].sort((a, b) => b.votes - a.votes).slice(0, MAX_IMAGE_PEARLS);
}

/**
 * A sala recusa mensagens grandes: numa partida muito longa, vão só as últimas frases e, à parte,
 * as mais votadas do começo, para a imagem do convidado sair igual à do host.
 */
export function fitPearlsView(view: PearlsView, maxBytes = MAX_PEARLS_BYTES): PearlsView {
  if (bytesUtf8(JSON.stringify(view)) <= maxBytes) return view;
  const top = topPearls(view.pearls);
  let bytes = bytesUtf8(JSON.stringify({ ...view, pearls: [], topOmitted: top }));
  let first = view.pearls.length;
  while (first > 0) {
    bytes += bytesUtf8(JSON.stringify(view.pearls[first - 1])) + 1;
    if (bytes > maxBytes) break;
    first -= 1;
  }
  return {
    ...view,
    pearls: view.pearls.slice(first),
    omitted: first,
    topOmitted: view.pearls.slice(0, first).filter((pearl) => top.includes(pearl)),
  };
}

function readPearlPlayer(value: unknown): PearlPlayer | null {
  if (!object(value) || typeof value.name !== 'string') return null;
  return { name: value.name, ...corDoLobby(value.cor) };
}

function readHighlight(value: unknown): PearlHighlight | null | undefined {
  if (value === null) return null;
  if (!object(value) || !natural(value.elapsedMs)) return undefined;
  const player = readPearlPlayer(value.player);
  return player ? { player, elapsedMs: value.elapsedMs } : undefined;
}

export function readPearlsView(data: Record<string, unknown>): PearlsView | null {
  const fastest = readHighlight(data.fastest);
  const slowest = readHighlight(data.slowest);
  if (
    data.tela !== 'adivinhe-a-frase-perolas' ||
    fastest === undefined ||
    slowest === undefined ||
    !natural(data.omitted)
  ) {
    return null;
  }
  const pearls = readPearls(data.pearls);
  // Um host com versão anterior do app não manda as mais votadas à parte.
  const topOmitted = data.topOmitted === undefined ? undefined : readPearls(data.topOmitted);
  if (!pearls || topOmitted === null) return null;
  return {
    tela: data.tela,
    fastest,
    slowest,
    pearls,
    omitted: data.omitted,
    ...(topOmitted && { topOmitted }),
  };
}

function readPearls(value: unknown): PearlView[] | null {
  if (!Array.isArray(value)) return null;
  const pearls: PearlView[] = [];
  for (const item of value as unknown[]) {
    if (!object(item)) return null;
    const { text, votes, elapsedMs, guessed } = item;
    const turn = readPearlPlayer(item.turn);
    const author = readPearlPlayer(item.author);
    if (
      !turn ||
      !author ||
      typeof text !== 'string' ||
      !natural(votes) ||
      !natural(elapsedMs) ||
      typeof guessed !== 'boolean'
    ) {
      return null;
    }
    pearls.push({ turn, author, text, votes, elapsedMs, guessed });
  }
  return pearls;
}
