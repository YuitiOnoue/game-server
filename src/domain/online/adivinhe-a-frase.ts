import {
  cleanPhrase,
  phrasePlayerOnTurn,
  type PhraseGame,
  type PhrasePlayerAction,
} from '../adivinhe-a-frase';

type BallotOption = { option: number; text: string; own: boolean };

export type PhraseView = {
  tela: 'adivinhe-a-frase';
  nome: string;
  gameId: number;
  turn: number;
  round: number;
  turnName: string;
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
    return { ...base, action: { kind: 'answer', guessed: action.guessed } };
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

  const base = { tela, nome, gameId, turn, round, turnName, guessing } as const;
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
