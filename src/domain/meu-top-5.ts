/**
 * Jogo Meu top 5 (docs/requisitos/jogos/meu-top-5.md, TOP-01 a TOP-05).
 * TypeScript puro: sem dependência de React Native ou do banco.
 *
 * É uma partida por jogador e sem turno (RF-03.8), em que cada vez fecha uma rodada do placar
 * (RF-05.2). Aqui ficam as listas, a distribuição, a ordem secreta, os palpites e os pontos.
 */
import { applyAction, type MatchConfig, type MatchState } from './match';
import { shuffle, type Random } from './random';
import { gameKey } from './ranking';
import { playerKey, setRoundPoints } from './scoring';
import type { PlayerId } from './teams';
import { MAX_TIMER_SECONDS, MIN_TIMER_SECONDS } from './timer';

export const TOP5_GAME_NAME = 'Meu top 5';
export const TOP5_SIZE = 5;
export const MIN_TOP5_PLAYERS = 2;
export const MAX_TOP5_THEME_LENGTH = 60;
export const MAX_TOP5_ITEM_LENGTH = 40;

/** TOP-01.3: tempo da vez, em segundos, aceito num jogo salvo ou importado (RF-15.9.3). */
export function isTop5Seconds(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= MIN_TIMER_SECONDS &&
    value <= MAX_TIMER_SECONDS
  );
}

/** TOP-04.2: como pontua quem ordenou. */
export const TOP5_BONUSES = ['each', 'all'] as const;
export type Top5Bonus = (typeof TOP5_BONUSES)[number];

/**
 * TOP-01.6: para quem cada um escreve. `hidden`: sorteado e secreto até a revelação. `random`:
 * sorteado, com o nome na tela de quem escreve. `order`: o próximo na ordem da sala, com o nome.
 */
export const TOP5_RECIPIENTS = ['hidden', 'random', 'order'] as const;
export type Top5Recipient = (typeof TOP5_RECIPIENTS)[number];

/** TOP-01.2: temas para tocar e preencher. */
export const TOP5_THEMES = [
  'Atividades no fim de semana',
  'Comidas favoritas',
  'Lugares para viajar',
  'Filmes e séries',
  'Coisas que irritam',
  'Superpoderes',
] as const;

export type Top5Config = {
  theme: string;
  seconds: number;
  bonus: Top5Bonus;
  /** Ausente em partidas antigas: `hidden`. */
  recipient?: Top5Recipient;
};

export const DEFAULT_TOP5_CONFIG: Top5Config = {
  theme: '',
  seconds: 120,
  bonus: 'each',
  recipient: 'hidden',
};

/** Itens que um jogador vai ordenar, escritos por outro (TOP-02.3). */
export type Top5Deal = { playerId: PlayerId; authorId: PlayerId; items: string[] };

/** Posições dos itens da vez, do 1º ao 5º lugar. */
export type Top5Order = number[];

export type Top5Phase =
  | { kind: 'writing'; lists: Record<PlayerId, string[]> }
  | {
      kind: 'guessing';
      /** Ordem de quem tem a vez; null até ele enviar. */
      ranking: Top5Order | null;
      guesses: Record<PlayerId, Top5Order>;
      /**
       * Fim do tempo (relógio do host), contado desde o início da vez (TOP-03.3). `null` só numa
       * vez aberta por uma versão antiga, em que ele começa quando a ordem é enviada.
       */
      endsAt: number | null;
    }
  | {
      kind: 'reveal';
      ranking: Top5Order;
      guesses: Record<PlayerId, Top5Order>;
      points: Record<PlayerId, number>;
    }
  /** TOP-05.3: quem tinha a vez saiu da sessão. */
  | { kind: 'skipped' };

/** Parte do jogo dentro do estado da partida. */
export type Top5Game = {
  config: Top5Config;
  /**
   * TOP-02.3: roda da distribuição: cada um escreve para o seguinte. Quem sai continua aqui e é
   * pulado. Ausente em partidas antigas, que sorteiam a roda ao distribuir.
   */
  circle?: PlayerId[];
  /** Uma vez por jogador, na ordem da sessão. Vazio enquanto o grupo escreve. */
  deals: Top5Deal[];
  /** Índice da vez em `deals`. */
  turn: number;
  phase: Top5Phase;
};

/** O que cada jogador faz, no próprio aparelho ou no do host. */
export type Top5Action =
  | { kind: 'write'; items: string[] }
  | { kind: 'rank'; order: Top5Order }
  | { kind: 'guess'; order: Top5Order };

export function top5MatchConfig(): MatchConfig {
  return {
    turnUnit: 'none',
    rules: { reverse: false, skip: false, eliminate: false },
    scoring: {
      by: 'player',
      allowNegative: false,
      win: { winner: 'highest', end: { type: 'manual' } },
      tie: 'draw',
    },
  };
}

function cleanText(raw: string, max: number): string | null {
  const text = raw.trim().replace(/\s+/g, ' ');
  if (!text || text.length > max || /[\p{Cc}\p{Cs}]/u.test(text)) return null;
  return text;
}

/** TOP-01.2: tema sem espaços sobrando, ou null se vazio ou longo demais. */
export const cleanTop5Theme = (raw: string) => cleanText(raw, MAX_TOP5_THEME_LENGTH);

/** TOP-01: jogo novo, esperando os itens. `null` se o tema não vale. */
export function createTop5(
  config: Top5Config,
  players: readonly PlayerId[],
  random: Random = Math.random,
): Top5Game | null {
  const theme = cleanTop5Theme(config.theme);
  if (!theme) return null;
  return {
    config: { ...config, theme },
    circle: config.recipient === 'order' ? [...players] : shuffle(players, random),
    deals: [],
    turn: 0,
    phase: { kind: 'writing', lists: {} },
  };
}

export type Top5ItemsError = 'incomplete' | 'duplicate';

/** TOP-02.1: cinco itens preenchidos e diferentes entre si (acento e maiúscula não contam). */
export function checkTop5Items(
  raw: readonly string[],
): { ok: true; items: string[] } | { ok: false; error: Top5ItemsError } {
  const items = raw.flatMap((item) => cleanText(item, MAX_TOP5_ITEM_LENGTH) ?? []);
  if (new Set(items.map(gameKey)).size !== items.length) return { ok: false, error: 'duplicate' };
  if (raw.length !== TOP5_SIZE || items.length !== TOP5_SIZE) {
    return { ok: false, error: 'incomplete' };
  }
  return { ok: true, items };
}

/** A ordem traz cada um dos cinco itens uma vez. */
export function isTop5Order(order: readonly number[]): boolean {
  return (
    order.length === TOP5_SIZE &&
    new Set(order).size === TOP5_SIZE &&
    order.every((i) => Number.isInteger(i) && i >= 0 && i < TOP5_SIZE)
  );
}

/** Quem está jogando agora: quem saiu fica só no placar. */
export function top5Players(state: MatchState): PlayerId[] {
  return state.score.competitors
    .filter((key) => !state.score.frozen.includes(key))
    .map((key) => Number(key.slice(2)));
}

/** Vez atual, ou undefined enquanto o grupo escreve. */
export const currentDeal = (game: Top5Game): Top5Deal | undefined => game.deals[game.turn];

export const isLastTop5Turn = (game: Top5Game) => game.turn >= game.deals.length - 1;

/** Quem ainda precisa enviar algo nesta fase. */
export function pendingTop5Players(state: MatchState): PlayerId[] {
  const game = state.top5;
  if (!game || state.status !== 'playing') return [];
  const { phase } = game;
  const players = top5Players(state);
  if (phase.kind === 'writing') return players.filter((id) => !phase.lists[id]);
  if (phase.kind !== 'guessing') return [];
  const onTurn = currentDeal(game)?.playerId;
  return players.filter((id) => (id === onTurn ? !phase.ranking : !phase.guesses[id]));
}

const withGame = (state: MatchState, change: Partial<Top5Game>): MatchState => ({
  ...state,
  top5: { ...state.top5!, ...change },
  undo: null,
});

/** TOP-03.3: a vez já começa com o tempo correndo. */
const newTurn = (config: Top5Config, now: number): Top5Phase => ({
  kind: 'guessing',
  ranking: null,
  guesses: {},
  endsAt: now + config.seconds * 1000,
});

/** Roda só com quem ainda joga. */
const activeCircle = (state: MatchState): PlayerId[] => {
  const players = top5Players(state);
  return (state.top5?.circle ?? []).filter((id) => players.includes(id));
};

/** TOP-01.6: para quem o jogador escreve, ou null se o grupo não deve saber. */
export function top5RecipientOf(state: MatchState, playerId: PlayerId): PlayerId | null {
  if ((state.top5?.config.recipient ?? 'hidden') === 'hidden') return null;
  const circle = activeCircle(state);
  const index = circle.indexOf(playerId);
  return index < 0 || circle.length < MIN_TOP5_PLAYERS ? null : circle[(index + 1) % circle.length];
}

/**
 * TOP-02.3: quando todos escreveram, cada um recebe os itens de quem vem antes na roda, então
 * ninguém fica com os próprios.
 */
function dealIfReady(state: MatchState, random: Random, now: number): MatchState {
  const phase = state.top5!.phase;
  if (phase.kind !== 'writing') return state;
  const players = top5Players(state);
  if (players.length < MIN_TOP5_PLAYERS || players.some((id) => !phase.lists[id])) return state;
  const circle = state.top5!.circle ? activeCircle(state) : shuffle(players, random);
  const deals = players.map((playerId) => {
    const authorId = circle.at(circle.indexOf(playerId) - 1)!;
    return { playerId, authorId, items: shuffle(phase.lists[authorId], random) };
  });
  return withGame(state, { deals, turn: 0, phase: newTurn(state.top5!.config, now) });
}

/** Posições certas de um palpite. */
export function top5Hits(ranking: Top5Order, guess: Top5Order | undefined): number {
  return guess ? ranking.filter((item, place) => guess[place] === item).length : 0;
}

/** TOP-04: pontos da vez de cada jogador. */
export function top5TurnPoints(
  ranking: Top5Order,
  guesses: Record<PlayerId, Top5Order>,
  onTurn: PlayerId,
  players: readonly PlayerId[],
  bonus: Top5Bonus,
): Record<PlayerId, number> {
  const guessers = players.filter((id) => id !== onTurn);
  const points: Record<PlayerId, number> = Object.fromEntries(
    guessers.map((id) => [id, top5Hits(ranking, guesses[id])]),
  );
  points[onTurn] =
    bonus === 'each'
      ? guessers.reduce((sum, id) => sum + points[id], 0)
      : guessers.length === 0
        ? 0
        : ranking.filter((item, place) => guessers.every((id) => guesses[id]?.[place] === item))
            .length;
  return points;
}

/** TOP-03.4: mostra a ordem e soma os pontos na rodada aberta. */
function reveal(state: MatchState): MatchState {
  const game = state.top5!;
  const deal = currentDeal(game);
  const { phase } = game;
  if (phase.kind !== 'guessing' || !phase.ranking || !deal) return state;
  const { ranking, guesses } = phase;
  const points = top5TurnPoints(
    ranking,
    guesses,
    deal.playerId,
    top5Players(state),
    game.config.bonus,
  );
  const score = Object.entries(points).reduce(
    (sheet, [id, value]) =>
      setRoundPoints(sheet, state.config.scoring, playerKey(Number(id)), value),
    state.score,
  );
  return withGame({ ...state, score }, { phase: { kind: 'reveal', ranking, guesses, points } });
}

const revealIfDone = (state: MatchState) =>
  pendingTop5Players(state).length === 0 ? reveal(state) : state;

/** TOP-02 e TOP-03: aceita a jogada só da pessoa certa, na vez e na fase em que ela vale. */
export function playTop5(
  state: MatchState,
  playerId: PlayerId,
  turn: number,
  action: Top5Action,
  now: number,
  random: Random = Math.random,
): MatchState {
  const game = state.top5;
  if (!game || turn !== game.turn || !pendingTop5Players(state).includes(playerId)) return state;
  const { phase } = game;

  if (phase.kind === 'writing') {
    if (action.kind !== 'write') return state;
    const checked = checkTop5Items(action.items);
    if (!checked.ok) return state;
    const lists = { ...phase.lists, [playerId]: checked.items };
    return dealIfReady(withGame(state, { phase: { kind: 'writing', lists } }), random, now);
  }
  if (phase.kind !== 'guessing' || action.kind === 'write' || !isTop5Order(action.order)) {
    return state;
  }
  const ranks = currentDeal(game)?.playerId === playerId;
  if (ranks !== (action.kind === 'rank')) return state;
  return revealIfDone(
    withGame(state, {
      phase: ranks
        ? {
            ...phase,
            ranking: action.order,
            endsAt: phase.endsAt ?? now + game.config.seconds * 1000,
          }
        : { ...phase, guesses: { ...phase.guesses, [playerId]: action.order } },
    }),
  );
}

/** Depois que o host volta, tempo para os palpites guardados chegarem (RF-14.9). */
export const TOP5_RETURN_MS = 5_000;
/** Atraso do relógio que indica que o aparelho do host ficou parado. */
const PAUSED_MS = 2_000;

/**
 * TOP-03.4: quanto esperar até revelar pelo tempo, ou 0 para revelar já. Se o prazo passou com o
 * host fora, ele espera mais um pouco, uma vez só (`waited`).
 */
export function top5ExpiryDelay(endsAt: number, now: number, waited: boolean): number {
  if (now < endsAt) return endsAt - now;
  return !waited && now - endsAt >= PAUSED_MS ? TOP5_RETURN_MS : 0;
}

/**
 * TOP-03.4: o tempo acabou; quem não enviou fica sem acerto. Sem a ordem de quem tem a vez não há
 * o que revelar: o jogo espera por ela.
 */
export function expireTop5(state: MatchState, turn: number, now: number): MatchState {
  const phase = state.top5?.phase;
  if (state.status !== 'playing' || state.top5?.turn !== turn || phase?.kind !== 'guessing') {
    return state;
  }
  return phase.endsAt !== null && now >= phase.endsAt ? reveal(state) : state;
}

/** TOP-03.5 e TOP-05.1: fecha a rodada e passa a vez; depois da última, encerra. */
export function nextTop5Turn(state: MatchState, turn: number, now: number): MatchState {
  const game = state.top5;
  if (!game || state.status !== 'playing' || game.turn !== turn) return state;
  if (game.phase.kind !== 'reveal' && game.phase.kind !== 'skipped') return state;
  // Uma vez pulada não teve pontos, então não vira rodada no placar.
  const closed = game.phase.kind === 'reveal' ? applyAction(state, { type: 'closeRound' }) : state;
  if (!isLastTop5Turn(game)) {
    return withGame(closed, { turn: turn + 1, phase: newTurn(game.config, now) });
  }
  const { undo: _undo, ...previous } = state;
  // Um só passo de desfazer, que volta para a revelação da última vez (RF-11).
  return { ...applyAction(closed, { type: 'finish' }), undo: { action: 'finish', previous } };
}

/** TOP-05.2: ao desfazer o fim no meio da adivinhação, o tempo recomeça inteiro. */
export function restartTop5Clock(state: MatchState, now: number): MatchState {
  const game = state.top5;
  if (state.status !== 'playing' || game?.phase.kind !== 'guessing') return state;
  return withGame(state, { phase: { ...game.phase, endsAt: now + game.config.seconds * 1000 } });
}

/** TOP-05.3: ajusta o jogo depois que o jogador já saiu do placar (RF-01.7). */
export function removeTop5Player(
  state: MatchState,
  playerId: PlayerId,
  now: number,
  random: Random = Math.random,
): MatchState {
  const game = state.top5;
  if (!game || state.status !== 'playing') return state;
  const { phase } = game;
  if (phase.kind === 'writing') {
    const { [playerId]: _list, ...lists } = phase.lists;
    return dealIfReady(withGame(state, { phase: { kind: 'writing', lists } }), random, now);
  }
  const deals = game.deals.filter((d, i) => i <= game.turn || d.playerId !== playerId);
  if (phase.kind !== 'guessing') return withGame(state, { deals });
  if (currentDeal(game)?.playerId === playerId) {
    return withGame(state, { deals, phase: { kind: 'skipped' } });
  }
  const { [playerId]: _guess, ...guesses } = phase.guesses;
  return revealIfDone(withGame(state, { deals, phase: { ...phase, guesses } }));
}
