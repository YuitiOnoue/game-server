import {
  cleanMostLikelyQuestion,
  contributeMostLikelyQuestion,
  mostLikelyGuestView,
  MAX_MOST_LIKELY_PLAYERS,
  MIN_MOST_LIKELY_PLAYERS,
  MAX_MOST_LIKELY_QUESTION_LENGTH,
  mostLikelySuggestions,
  voteMostLikely,
  type MostLikelyGame,
  type MostLikelyPlayer,
  type MostLikelyResult,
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

export function telaMostLikely(game: MostLikelyGame, playerId: number, page = 0, now = Date.now()) {
  const view = mostLikelyGuestView(game, playerId, page, now);
  if (!view) return null;
  const tela: TelaMostLikely = { tela: 'quem-e-mais-provavel', ...view };
  return bytesUtf8(JSON.stringify(tela)) <= MAX_MOST_LIKELY_VIEW_BYTES ? tela : null;
}

export function mostLikelyMessage(gameId: string, action: MostLikelyAction): MostLikelyMessage {
  return { acao: 'quem-e-mais-provavel', gameId, action };
}

const positive = (value: unknown): value is number => natural(value) && value > 0;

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
    case 'vote': {
      const { round, choice } = action;
      if (!positive(round) || !positive(choice)) return null;
      return mostLikelyMessage(gameId, { kind: 'vote', round, choice });
    }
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
  now = Date.now(),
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
      const next = contributeMostLikelyQuestion(
        game,
        message.gameId,
        playerId,
        action.text,
        now,
        random,
      );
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

function readPlayers(value: unknown): MostLikelyPlayer[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length < MIN_MOST_LIKELY_PLAYERS || value.length > MAX_MOST_LIKELY_PLAYERS) {
    return null;
  }
  const players: MostLikelyPlayer[] = [];
  for (const item of value) {
    if (!objeto(item) || !positive(item.id) || typeof item.name !== 'string') return null;
    if (players.some((p) => p.id === item.id)) return null;
    players.push({ id: item.id, name: item.name, ...(natural(item.cor) && { cor: item.cor }) });
  }
  return players;
}

function readIds(value: unknown, players: readonly MostLikelyPlayer[]): number[] | null {
  if (!Array.isArray(value) || value.length > players.length) return null;
  const ids: number[] = [];
  for (const id of value) {
    if (!positive(id) || ids.includes(id) || !players.some((p) => p.id === id)) return null;
    ids.push(id);
  }
  return ids;
}

function readCounts(value: unknown, players: readonly MostLikelyPlayer[], key: 'votes' | 'points') {
  if (!Array.isArray(value) || value.length !== players.length) return null;
  const rows: { id: number; count: number }[] = [];
  for (const item of value) {
    if (!objeto(item)) return null;
    const { id } = item;
    const count = item[key];
    if (!positive(id) || !natural(count)) return null;
    if (!players.some((p) => p.id === id) || rows.some((p) => p.id === id)) return null;
    rows.push({ id, count });
  }
  return rows;
}

function readResult(
  value: unknown,
  players: readonly MostLikelyPlayer[],
  mode: MostLikelyGame['config']['resultMode'],
): MostLikelyResult | null {
  if (!objeto(value) || !positive(value.round) || typeof value.question !== 'string') return null;
  if (value.question.length > MAX_MOST_LIKELY_QUESTION_LENGTH || value.mode !== mode) return null;
  const leaders = readIds(value.leaders, players);
  if (!leaders?.length) return null;
  const base = { round: value.round, question: value.question, leaders };
  // QMP-03: reconstruct a hidden result without totals or individual scorers.
  if (mode === 'hidden') return { ...base, mode };
  const counts = readCounts(value.totals, players, 'votes');
  const scorers = readIds(value.scorers, players);
  if (!counts || !scorers) return null;
  if (counts.reduce((sum, row) => sum + row.count, 0) !== players.length) return null;
  const highest = Math.max(...counts.map((row) => row.count));
  const expected = counts.filter((row) => row.count === highest);
  if (expected.length !== leaders.length || expected.some((row) => !leaders.includes(row.id))) {
    return null;
  }
  if (scorers.length !== highest * leaders.length) return null;
  return {
    ...base,
    mode,
    totals: counts.map(({ id, count }) => ({ id, votes: count })),
    scorers,
  };
}

/** QMP-03 e QMP-05: o convidado só interpreta campos públicos e uma página por mensagem. */
export function lerTelaMostLikely(data: unknown): TelaMostLikely | null {
  if (!objeto(data) || data.tela !== 'quem-e-mais-provavel') return null;
  const { id, round, phase, question, remainingMs, count, resultMode } = data;
  const { confirmed, confirmedCount, resultCount, resultPage } = data;
  if (
    typeof id !== 'string' ||
    !id ||
    id.length > 128 ||
    !natural(round) ||
    (round === 0 && phase !== 'writing' && phase !== 'finished') ||
    (phase !== 'writing' && phase !== 'voting' && phase !== 'result' && phase !== 'finished') ||
    typeof question !== 'string' ||
    question.length > MAX_MOST_LIKELY_QUESTION_LENGTH ||
    (remainingMs !== null && (phase !== 'voting' || !natural(remainingMs))) ||
    (count !== 0 && count !== 5 && count !== 10 && count !== 15 && count !== 20) ||
    (resultMode !== 'open' && resultMode !== 'hidden') ||
    typeof confirmed !== 'boolean' ||
    !natural(confirmedCount) ||
    !natural(resultCount) ||
    resultCount > round
  ) {
    return null;
  }
  const players = readPlayers(data.players);
  if (!players || confirmedCount > players.length) return null;
  if (!Array.isArray(data.results) || data.results.length > 1) return null;
  const results: MostLikelyResult[] = [];
  for (const item of data.results) {
    const result = readResult(item, players, resultMode);
    if (!result || result.round > round) return null;
    results.push(result);
  }
  if (phase === 'finished') {
    if (!natural(resultPage) || resultPage >= Math.max(1, resultCount)) return null;
    if (results.length !== (resultCount ? 1 : 0)) return null;
  } else {
    if (resultPage !== undefined) return null;
    if (phase !== 'result' && results.length) return null;
    if (phase === 'result' && results[0]?.round !== round) return null;
  }
  let scores: TelaMostLikely['scores'];
  if (phase === 'finished' || resultMode === 'open') {
    const rows = readCounts(data.scores, players, 'points');
    if (!rows || rows.some((row) => row.count > resultCount)) return null;
    scores = rows.map(({ id, count }) => ({ id, points: count }));
  }
  return {
    tela: 'quem-e-mais-provavel',
    id,
    round,
    phase,
    players,
    question,
    remainingMs,
    count,
    resultMode,
    confirmed,
    confirmedCount,
    resultCount,
    resultPage: phase === 'finished' && natural(resultPage) ? resultPage : undefined,
    results,
    scores,
  };
}

/** Respostas de escrita e sugestões pertencem somente ao pedido do próprio aparelho. */
export function readMostLikelyReply(data: unknown): MostLikelyReply | null {
  if (!objeto(data)) return null;
  if (data.kind === 'view') {
    const view = lerTelaMostLikely(data.view);
    return view ? { kind: 'view', view } : null;
  }
  const { gameId, requestId } = data;
  if (typeof gameId !== 'string' || !gameId || !natural(requestId)) return null;
  if (data.kind === 'written' && typeof data.accepted === 'boolean') {
    return { kind: 'written', gameId, requestId, accepted: data.accepted };
  }
  if (data.kind !== 'suggestions' || !Array.isArray(data.questions)) return null;
  if (data.questions.length > 5) return null;
  const questions: string[] = [];
  for (const raw of data.questions) {
    if (typeof raw !== 'string') return null;
    const question = cleanMostLikelyQuestion(raw);
    if (!question || questions.includes(question)) return null;
    questions.push(question);
  }
  return { kind: 'suggestions', gameId, requestId, questions };
}
