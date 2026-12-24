/**
 * "Quem sou eu?" (docs/requisitos/jogos/quem-sou-eu.md): cada jogador recebe um personagem
 * que todos veem, menos ele, e descobre quem é com perguntas de sim ou não. Quem acerta sai
 * da roda; a ordem de acerto vira a colocação, e o último perde.
 */
import { MAX_WORD_LENGTH } from './dictionary';
import { shuffle, type Random } from './random';

/** QSE-01.1: precisa de pelo menos 2 jogadores. */
export const MIN_QSE_PLAYERS = 2;
export const MAX_QSE_CHARACTER_LENGTH = MAX_WORD_LENGTH;
/** QSE-01.3: categoria do dicionário sugerida (RF-08.4). */
export const QSE_DEFAULT_CATEGORY = 'Personagens';
/** QSE-01.4: tempo de cada vez, em segundos; `null` = sem timer. */
export const QSE_TURN_OPTIONS = [null, 30, 60, 120] as const;
export type QseTurnSeconds = (typeof QSE_TURN_OPTIONS)[number];

/** De onde vêm os personagens (QSE-01.2). */
export type QseSource = 'dicionario' | 'jogadores';

export type QsePlayer = { id: number; name: string };

/**
 * `escrever`: cada um escreve o personagem do seguinte (QSE-02). `distribuir`: a mesa vê o
 * personagem de cada um (QSE-03). `jogo`: as vezes (QSE-04). `fim`: a colocação (QSE-05).
 */
export type QsePhase = 'escrever' | 'distribuir' | 'jogo' | 'fim';

export type QseState = {
  /** A roda, na ordem da sessão quando o jogo começou (nome guardado na hora). */
  players: QsePlayer[];
  source: QseSource;
  turnSeconds: QseTurnSeconds;
  phase: QsePhase;
  /** Personagem de cada jogador, por id. */
  characters: Record<number, string>;
  /** Em `escrever`, quem está escrevendo; em `distribuir`, de quem é o personagem na tela. */
  step: number;
  /** Índice na roda de quem está na vez (QSE-04). */
  turn: number;
  /** Quem já acertou, na ordem de acerto (QSE-04.4). */
  guessed: number[];
  /** Conta as jogadas: troca o timer a cada vez (QSE-01.4). */
  moves: number;
};

export function canOfferQse(playerCount: number): boolean {
  return playerCount >= MIN_QSE_PLAYERS;
}

export function cleanCharacter(text: string): string {
  return text.trim().replace(/\s+/g, ' ').slice(0, MAX_QSE_CHARACTER_LENGTH);
}

/**
 * QSE-01.2: começa o jogo. Com personagens do dicionário, já vai para a distribuição;
 * com personagens escritos pelos jogadores, começa pela escrita.
 */
export function createQse(options: {
  players: readonly QsePlayer[];
  source: QseSource;
  turnSeconds: QseTurnSeconds;
  /** Obrigatório com `dicionario`: um personagem por jogador, na ordem da roda. */
  characters?: readonly string[];
}): QseState {
  const { players, source, turnSeconds } = options;
  if (players.length < MIN_QSE_PLAYERS) throw new Error('Poucos jogadores para o Quem sou eu?');
  const characters: Record<number, string> = {};
  if (source === 'dicionario') {
    const list = options.characters ?? [];
    if (list.length < players.length) throw new Error('Faltam personagens.');
    players.forEach((p, i) => (characters[p.id] = cleanCharacter(list[i])));
  }
  return {
    players: players.map((p) => ({ id: p.id, name: p.name })),
    source,
    turnSeconds,
    phase: source === 'dicionario' ? 'distribuir' : 'escrever',
    characters,
    step: 0,
    turn: 0,
    guessed: [],
    moves: 0,
  };
}

/**
 * QSE-01.3: sorteia um personagem diferente para cada jogador, primeiro entre os que ainda
 * não saíram na sessão (RF-08.3); só completa com os que já saíram se faltarem. `null` se a
 * lista não tem personagens diferentes para todos.
 */
export function pickCharacters<T extends { id: number; text: string }>(
  pool: readonly T[],
  drawnIds: ReadonlySet<number>,
  count: number,
  random: Random,
): { words: T[]; nextCycle: T[] | null } | null {
  const keyOf = (w: T) => cleanCharacter(w.text).toLocaleLowerCase('pt-BR');
  // Um nome conta como já sorteado se qualquer palavra com ele já saiu.
  const drawnKeys = new Set(pool.filter((w) => drawnIds.has(w.id)).map(keyOf));
  const seen = new Set<string>();
  const fresh: T[] = [];
  const used: T[] = [];
  for (const word of pool) {
    const key = keyOf(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    (drawnKeys.has(key) ? used : fresh).push(word);
  }
  if (fresh.length + used.length < count) return null;
  const remaining = shuffle(fresh, random);
  const reused = shuffle(used, random);
  const nextCycle = remaining.length < count ? reused.slice(0, count - remaining.length) : null;
  return {
    words: shuffle([...remaining, ...(nextCycle ?? [])].slice(0, count), random),
    nextCycle,
  };
}

/** QSE-02.1: quem escreve e para quem (o seguinte na roda). */
export function writingPair(state: QseState): { writer: QsePlayer; target: QsePlayer } | null {
  if (state.phase !== 'escrever') return null;
  const n = state.players.length;
  return { writer: state.players[state.step], target: state.players[(state.step + 1) % n] };
}

/** QSE-02.2: guarda o personagem escrito e passa para o próximo; o último abre a distribuição. */
export function writeCharacter(state: QseState, text: string): QseState {
  const pair = writingPair(state);
  const clean = cleanCharacter(text);
  if (!pair || !clean) return state;
  const characters = { ...state.characters, [pair.target.id]: clean };
  const step = state.step + 1;
  if (step < state.players.length) return { ...state, characters, step };
  return { ...state, characters, phase: 'distribuir', step: 0 };
}

/** QSE-03.1: de quem é o personagem que a mesa está vendo. */
export function revealing(state: QseState): { player: QsePlayer; character: string } | null {
  if (state.phase !== 'distribuir') return null;
  const player = state.players[state.step];
  return { player, character: state.characters[player.id] ?? '' };
}

/** QSE-03.2: próximo personagem; depois do último, começa o jogo com o primeiro da roda. */
export function nextReveal(state: QseState): QseState {
  if (state.phase !== 'distribuir') return state;
  const step = state.step + 1;
  return step < state.players.length ? { ...state, step } : startQseTurns(state);
}

/** QSE-07.4: com todos no próprio aparelho, a distribuição acaba sem mostrar um por um. */
export function startQseTurns(state: QseState): QseState {
  if (state.phase !== 'distribuir') return state;
  return { ...state, phase: 'jogo', step: 0, turn: 0, moves: state.moves + 1 };
}

/** Quem ainda está na roda (não acertou), na ordem da roda. */
export function playersInPlay(state: QseState): QsePlayer[] {
  const done = new Set(state.guessed);
  return state.players.filter((p) => !done.has(p.id));
}

/** QSE-04.1: quem está na vez. */
export function currentQsePlayer(state: QseState): QsePlayer | null {
  return state.phase === 'jogo' ? (state.players[state.turn] ?? null) : null;
}

/** Próximo da roda depois de `from` que ainda não acertou. */
function nextTurn(state: QseState, from: number, guessed: readonly number[]): number {
  const n = state.players.length;
  const done = new Set(guessed);
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!done.has(state.players[i].id)) return i;
  }
  return from;
}

/** QSE-04.8: quem joga depois de quem está na vez, pulando quem já acertou. */
export function nextQsePlayer(state: QseState): QsePlayer | null {
  if (state.phase !== 'jogo') return null;
  return state.players[nextTurn(state, state.turn, state.guessed)];
}

/** QSE-04.2 e QSE-04.3: resposta "não" ou palpite errado passam a vez. */
export function passQseTurn(state: QseState): QseState {
  if (state.phase !== 'jogo') return state;
  return { ...state, turn: nextTurn(state, state.turn, state.guessed), moves: state.moves + 1 };
}

/**
 * QSE-04.4: palpite certo. Quem está na vez sai da roda e a vez passa ao seguinte; quando
 * sobra um só, o jogo acaba (QSE-05.1).
 */
export function markQseGuessed(state: QseState): QseState {
  const player = currentQsePlayer(state);
  if (!player) return state;
  const guessed = [...state.guessed, player.id];
  const moves = state.moves + 1;
  if (state.players.length - guessed.length <= 1) {
    return { ...state, guessed, phase: 'fim', moves };
  }
  return { ...state, guessed, turn: nextTurn(state, state.turn, guessed), moves };
}

/** QSE-06.2: o que o "Desfazer" vai desfazer, comparando com o estado guardado. */
export function qseUndoLabel(previous: QseState | null, state: QseState): string {
  if (!previous) return 'Desfazer';
  if (previous.phase === 'escrever') return 'Desfazer personagem escrito';
  if (previous.phase === 'distribuir') {
    return state.phase === 'jogo' ? 'Desfazer começo do jogo' : 'Desfazer próximo personagem';
  }
  return previous.guessed.length !== state.guessed.length
    ? 'Desfazer acerto'
    : 'Desfazer passagem de vez';
}

export type QsePlacement = {
  position: number;
  player: QsePlayer;
  character: string;
  /** O último, que não acertou (QSE-05.1). */
  lost: boolean;
};

/** QSE-05.1: a ordem de acerto vira a colocação; quem sobrou fica em último e perde. */
export function qsePlacement(state: QseState): QsePlacement[] {
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const rows: QsePlacement[] = state.guessed.map((id, i) => ({
    position: i + 1,
    player: byId.get(id) as QsePlayer,
    character: state.characters[id] ?? '',
    lost: false,
  }));
  if (state.phase !== 'fim') return rows;
  playersInPlay(state).forEach((player) =>
    rows.push({
      position: rows.length + 1,
      player,
      character: state.characters[player.id] ?? '',
      lost: true,
    }),
  );
  return rows;
}
