/**
 * Meu top 5 no modo online (docs/requisitos/jogos/meu-top-5.md): o que o aparelho de cada
 * jogador mostra e o que ele pode enviar. O jogo continua no host (RF-14.7); aqui só se decide a
 * tela de cada um (RF-14.8).
 */
import type { MatchState } from '../match';
import {
  checkTop5Items,
  currentDeal,
  isTop5Order,
  TOP5_SIZE,
  top5Hits,
  top5RecipientOf,
  type Top5Action,
} from '../meu-top-5';
import { matchPlacement } from '../placement';
import type { PlayerId } from '../teams';
import { corDoLobby } from './impostor';

export type Top5Person = { nome: string; cor?: number };

type Top5PhaseView =
  /** TOP-01.6: `recipient` é null quando o grupo escreve sem saber para quem. */
  | { kind: 'write'; recipient: Top5Person | null }
  | { kind: 'wrote' }
  | { kind: 'rank'; items: string[]; remainingMs: number | null }
  | { kind: 'guess'; items: string[]; remainingMs: number | null }
  /** Já enviou a ordem ou o palpite. */
  | { kind: 'sent'; remainingMs: number | null }
  | {
      kind: 'reveal';
      author: Top5Person;
      /** Itens do 1º ao 5º lugar. */
      ranking: string[];
      /** Palpite deste jogador, na mesma ordem; null para quem tinha a vez ou não enviou. */
      guess: string[] | null;
      hits: number | null;
      points: (Top5Person & { points: number })[];
    }
  | { kind: 'skipped' }
  /** TOP-05.1: colocação final. */
  | { kind: 'end'; placement: (Top5Person & { position: number; points: number })[] };

export type Top5View = {
  tela: 'meu-top-5';
  nome: string;
  matchId: number;
  turn: number;
  turns: number;
  theme: string;
  /** De quem é a vez; null enquanto o grupo escreve e no fim. */
  onTurn: Top5Person | null;
  /** Este aparelho é de quem tem a vez. */
  mine: boolean;
  phase: Top5PhaseView;
};

/** Nome e cor de um jogador, inclusive de quem já saiu da sessão. */
export type Top5PersonOf = (id: PlayerId) => Top5Person;

/**
 * RF-14.8: tela de um jogador, só com o que ele pode ver agora. `null` para quem não está na
 * partida (TOP-01.5).
 */
export function top5View(
  matchId: number,
  state: MatchState,
  playerId: PlayerId,
  personOf: Top5PersonOf,
  now: number,
): Top5View | null {
  if (!state.score.competitors.includes(`p:${playerId}`)) return null;
  const phase = phaseView(state, playerId, personOf, now);
  const game = state.top5;
  if (!phase || !game) return null;
  const deal = state.status === 'playing' ? currentDeal(game) : undefined;
  return {
    tela: 'meu-top-5',
    nome: personOf(playerId).nome,
    matchId,
    turn: game.turn,
    turns: game.deals.length,
    theme: game.config.theme,
    onTurn: deal ? personOf(deal.playerId) : null,
    mine: deal?.playerId === playerId,
    phase,
  };
}

function phaseView(
  state: MatchState,
  playerId: PlayerId,
  personOf: Top5PersonOf,
  now: number,
): Top5PhaseView | null {
  const game = state.top5;
  if (!game) return null;
  if (state.status === 'finished') {
    return {
      kind: 'end',
      placement: matchPlacement(state).map(({ key, position, total }) => ({
        ...personOf(Number(key.slice(2))),
        position,
        points: total,
      })),
    };
  }
  const { phase } = game;
  if (phase.kind === 'writing') {
    if (phase.lists[playerId]) return { kind: 'wrote' };
    const recipient = top5RecipientOf(state, playerId);
    return { kind: 'write', recipient: recipient === null ? null : personOf(recipient) };
  }
  if (phase.kind === 'skipped') return phase;
  const deal = currentDeal(game);
  if (!deal) return null;
  const mine = deal.playerId === playerId;
  if (phase.kind === 'guessing') {
    const remainingMs = phase.endsAt === null ? null : Math.max(0, phase.endsAt - now);
    if (mine ? phase.ranking : phase.guesses[playerId]) return { kind: 'sent', remainingMs };
    return { kind: mine ? 'rank' : 'guess', items: deal.items, remainingMs };
  }
  const guess = phase.guesses[playerId];
  const named = (order: readonly number[]) => order.map((item) => deal.items[item]);
  return {
    kind: 'reveal',
    author: personOf(deal.authorId),
    ranking: named(phase.ranking),
    guess: guess ? named(guess) : null,
    hits: mine ? null : top5Hits(phase.ranking, guess),
    points: Object.entries(phase.points)
      .map(([id, points]) => ({ ...personOf(Number(id)), points }))
      .sort((a, b) => b.points - a.points),
  };
}

type Top5Message = { acao: 'meu-top-5'; matchId: number; turn: number; action: Top5Action };

export function top5Message(view: Top5View, action: Top5Action): Top5Message {
  return { acao: 'meu-top-5', matchId: view.matchId, turn: view.turn, action };
}

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const natural = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const texts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string');
const fiveTexts = (value: unknown): value is string[] => texts(value) && value.length === TOP5_SIZE;

/** RF-14.13: o host valida os dados da mensagem antes de aplicar a regra do jogo. */
export function readTop5Message(data: unknown): Top5Message | null {
  if (!object(data) || data.acao !== 'meu-top-5') return null;
  const { matchId, turn, action } = data;
  if (!natural(matchId) || !natural(turn) || !object(action)) return null;
  const base = { acao: 'meu-top-5' as const, matchId, turn };
  if (action.kind === 'write' && texts(action.items)) {
    const checked = checkTop5Items(action.items);
    return checked.ok ? { ...base, action: { kind: 'write', items: checked.items } } : null;
  }
  if ((action.kind === 'rank' || action.kind === 'guess') && Array.isArray(action.order)) {
    const order = action.order as number[];
    return isTop5Order(order) ? { ...base, action: { kind: action.kind, order } } : null;
  }
  return null;
}

function readPerson(value: unknown): Top5Person | null {
  if (!object(value) || typeof value.nome !== 'string') return null;
  return { nome: value.nome, ...corDoLobby(value.cor) };
}

/** Lista de jogadores com números (pontos, posição). */
function readRows<K extends string>(
  value: unknown,
  keys: readonly K[],
): (Top5Person & Record<K, number>)[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.map((item: unknown) => {
    const person = readPerson(item);
    if (!person || !object(item) || !keys.every((key) => natural(item[key]))) return null;
    const numbers = Object.fromEntries(keys.map((key) => [key, item[key]])) as Record<K, number>;
    return { ...person, ...numbers };
  });
  return rows.every((row) => row !== null) ? rows : null;
}

function readPhase(phase: Record<string, unknown>): Top5PhaseView | null {
  const { kind, items, remainingMs } = phase;
  const validTime = (value: unknown): value is number | null => value === null || natural(value);
  switch (kind) {
    // Um host com app anterior não manda o destinatário nem o tempo de quem ordena.
    case 'write': {
      const recipient = phase.recipient == null ? null : readPerson(phase.recipient);
      return phase.recipient != null && !recipient ? null : { kind, recipient };
    }
    case 'wrote':
    case 'skipped':
      return { kind };
    case 'rank': {
      const left = remainingMs ?? null;
      return fiveTexts(items) && validTime(left) ? { kind, items, remainingMs: left } : null;
    }
    case 'guess':
      return fiveTexts(items) && validTime(remainingMs) ? { kind, items, remainingMs } : null;
    case 'sent':
      return validTime(remainingMs) ? { kind, remainingMs } : null;
    case 'reveal': {
      const { ranking, guess, hits } = phase;
      const author = readPerson(phase.author);
      const points = readRows(phase.points, ['points']);
      if (
        !author ||
        !points ||
        !fiveTexts(ranking) ||
        !(guess === null || fiveTexts(guess)) ||
        !(hits === null || natural(hits))
      ) {
        return null;
      }
      return { kind, author, ranking, guess, hits, points };
    }
    case 'end': {
      const placement = readRows(phase.placement, ['position', 'points']);
      return placement && { kind, placement };
    }
    default:
      return null;
  }
}

/** Lê a tela mandada pelo host, no aparelho do convidado. */
export function readTop5View(data: Record<string, unknown>): Top5View | null {
  const { tela, nome, matchId, turn, turns, theme, mine } = data;
  if (
    tela !== 'meu-top-5' ||
    typeof nome !== 'string' ||
    !natural(matchId) ||
    !natural(turn) ||
    !natural(turns) ||
    typeof theme !== 'string' ||
    typeof mine !== 'boolean' ||
    !object(data.phase)
  ) {
    return null;
  }
  const onTurn = data.onTurn === null ? null : readPerson(data.onTurn);
  const phase = readPhase(data.phase);
  if (!phase || (data.onTurn !== null && !onTurn)) return null;
  return { tela, nome, matchId, turn, turns, theme, onTurn, mine, phase };
}
