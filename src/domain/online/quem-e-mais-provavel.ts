import {
  cleanMostLikelyQuestion,
  contributeMostLikelyQuestion,
  mostLikelyGuestView,
  mostLikelySuggestions,
  voteMostLikely,
  type MostLikelyGame,
} from '../quem-e-mais-provavel';
import type { Random } from '../random';
import { bytesUtf8, MAX_BYTES_HOST } from './protocolo';
import { natural, objeto } from './validacao';

/** RF-14.13: folga para o envelope e os metadados acrescentados pelo host. */
export const MAX_MOST_LIKELY_VIEW_BYTES = MAX_BYTES_HOST - 2048;

type View = NonNullable<ReturnType<typeof mostLikelyGuestView>>;
export type TelaMostLikely = View & { tela: 'quem-e-mais-provavel' };

export type MostLikelyAction =
  | { kind: 'vote'; round: number; choice: number }
  | { kind: 'write'; text: string; requestId: number }
  | { kind: 'suggestions'; requestId: number }
  | { kind: 'page'; page: number };

export type MostLikelyMessage = {
  acao: 'quem-e-mais-provavel';
  gameId: string;
  action: MostLikelyAction;
};

export type MostLikelyReply =
  | { kind: 'view'; view: TelaMostLikely }
  | { kind: 'suggestions'; gameId: string; requestId: number; questions: string[] }
  | { kind: 'written'; gameId: string; requestId: number; accepted: boolean };

export function telaMostLikely(
  game: MostLikelyGame,
  playerId: number,
  page = 0,
): TelaMostLikely | null {
  const view = mostLikelyGuestView(game, playerId, page);
  if (!view) return null;
  const tela: TelaMostLikely = { tela: 'quem-e-mais-provavel', ...view };
  return bytesUtf8(JSON.stringify(tela)) <= MAX_MOST_LIKELY_VIEW_BYTES ? tela : null;
}

export function mostLikelyMessage(gameId: string, action: MostLikelyAction): MostLikelyMessage {
  return { acao: 'quem-e-mais-provavel', gameId, action };
}

/** QMP-02 e QMP-03: valida o formato; jamais usa a identidade declarada pelo remetente. */
export function readMostLikelyMessage(data: unknown): MostLikelyMessage | null {
  if (
    !objeto(data) ||
    data.acao !== 'quem-e-mais-provavel' ||
    typeof data.gameId !== 'string' ||
    !data.gameId ||
    data.gameId.length > 128 ||
    !objeto(data.action)
  ) {
    return null;
  }
  const { action, gameId } = data;
  switch (action.kind) {
    case 'vote':
      return natural(action.round) && action.round > 0 && natural(action.choice) && action.choice > 0
        ? mostLikelyMessage(gameId, {
            kind: 'vote',
            round: action.round,
            choice: action.choice,
          })
        : null;
    case 'write': {
      if (!natural(action.requestId) || typeof action.text !== 'string') return null;
      const text = cleanMostLikelyQuestion(action.text);
      return text
        ? mostLikelyMessage(gameId, { kind: 'write', requestId: action.requestId, text })
        : null;
    }
    case 'suggestions':
      return natural(action.requestId)
        ? mostLikelyMessage(gameId, { kind: 'suggestions', requestId: action.requestId })
        : null;
    case 'page':
      return natural(action.page)
        ? mostLikelyMessage(gameId, { kind: 'page', page: action.page })
        : null;
    default:
      return null;
  }
}

/**
 * RF-14.8 e RF-14.13: o chamador resolve o jogador pelo aparelho ligado à sala.
 * Respostas individuais (sugestões, confirmação de escrita, página) nunca são broadcast.
 */
export function receiveMostLikely(
  game: MostLikelyGame,
  roomCode: string,
  playerId: number,
  data: unknown,
  random: Random = Math.random,
): { game: MostLikelyGame; reply: MostLikelyReply | null } {
  const message = readMostLikelyMessage(data);
  if (
    game.roomCode !== roomCode ||
    !message ||
    message.gameId !== game.id ||
    !game.players.some(({ id }) => id === playerId)
  ) {
    return { game, reply: null };
  }
  const { action } = message;
  switch (action.kind) {
    case 'vote':
      return {
        game: voteMostLikely(game, message.gameId, action.round, playerId, action.choice),
        reply: null,
      };
    case 'write': {
      if (game.phase === 'finished') return { game, reply: null };
      const next = contributeMostLikelyQuestion(game, message.gameId, playerId, action.text);
      return {
        game: next,
        reply: {
          kind: 'written',
          gameId: game.id,
          requestId: action.requestId,
          accepted: next !== game,
        },
      };
    }
    case 'suggestions':
      return {
        game,
        reply:
          game.phase === 'finished'
            ? null
            : {
                kind: 'suggestions',
                gameId: game.id,
                requestId: action.requestId,
                questions: mostLikelySuggestions(game, random),
              },
      };
    case 'page': {
      const view = game.phase === 'finished' ? telaMostLikely(game, playerId, action.page) : null;
      return { game, reply: view ? { kind: 'view', view } : null };
    }
  }
}
