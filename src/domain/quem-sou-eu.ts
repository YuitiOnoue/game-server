/**
 * "Quem sou eu?" (docs/requisitos/jogos/quem-sou-eu.md): cada jogador recebe um personagem
 * que todos veem, menos ele, e descobre quem é com perguntas de sim ou não. Quem acerta sai
 * da roda; a colocação sai da rodada do acerto e do tempo usado.
 */
import { MAX_WORD_LENGTH } from './dictionary';
import type { OneDevice } from './online/one-device';
import { shuffle, type Random } from './random';
import { formatSeconds, MAX_TIMER_SECONDS, MIN_TIMER_SECONDS } from './timer';

/** QSE-01.1: precisa de pelo menos 2 jogadores. */
export const MIN_QSE_PLAYERS = 2;
export const MAX_QSE_CHARACTER_LENGTH = MAX_WORD_LENGTH;
/** QSE-01.3: categoria do dicionário sugerida (RF-08.4). */
export const QSE_DEFAULT_CATEGORY = 'Personagens';
/** QSE-01.4: tempo de cada vez, em segundos; `null` = sem timer. */
export type QseTurnSeconds = number | null;
export const QSE_DEFAULT_TURN_SECONDS = 60;

/** Valor aceito num jogo salvo ou importado (RF-15.9.3). */
export function isQseTurnSeconds(value: unknown): value is QseTurnSeconds {
  return (
    value === null ||
    (Number.isSafeInteger(value) &&
      (value as number) >= MIN_TIMER_SECONDS &&
      (value as number) <= MAX_TIMER_SECONDS)
  );
}

/** De onde vêm os personagens (QSE-01.2). */
export type QseSource = 'dicionario' | 'jogadores';

/** QSE-01.7: destinatário na escrita pelo grupo. */
export type QseRecipient = 'hidden' | 'random' | 'order';

/**
 * Quando o jogo termina (QSE-01.5). `ultimo`: só falta um, que perde. `podio`: 3 acertaram e a
 * rodada acabou.
 */
export type QseFinish = 'ultimo' | 'podio';
const PODIUM = 3;
/** QSE-01.5: com menos jogadores, o pódio seria quase igual a "Só faltar um". */
export const MIN_QSE_PODIUM_PLAYERS = 5;

export type QsePlayer = { id: number; name: string };

/**
 * `escrever`: cada um escreve um personagem (QSE-02). `distribuir`: a mesa vê o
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
  /** Em `escrever`, o primeiro que falta escrever; em `distribuir`, de quem é o personagem na tela. */
  step: number;
  /** Índice na roda de quem está na vez (QSE-04). */
  turn: number;
  /** Quem já acertou, na ordem de acerto (QSE-04.4). */
  guessed: number[];
  /** Conta as jogadas: troca o timer a cada vez (QSE-01.4). */
  moves: number;
  /** Ausente nos jogos salvos antes da opção: `ultimo`. */
  finish?: QseFinish;
  /** Volta da roda em andamento, a partir de 1 (QSE-04.6). Ausente nos jogos salvos antes dela. */
  round?: number;
  /** Tempo usado por jogador em todas as suas vezes, em ms (QSE-04.7). */
  times?: Record<number, number>;
  /** Rodada em que cada um acertou (QSE-05.1). */
  guessedRounds?: Record<number, number>;
  /** QSE-02.3: quem escreve vê os já escolhidos. Ausente nos jogos salvos antes dela: desligada. */
  showWritten?: boolean;
  /** QSE-01.7: cada um escreve para o seguinte no círculo sorteado. Sem sorteio, vale a ordem da sessão. */
  assignment?: { mode: Exclude<QseRecipient, 'order'>; circle: number[] };
} & OneDevice;

export function canOfferQse(playerCount: number): boolean {
  return playerCount >= MIN_QSE_PLAYERS;
}

export function canOfferPodium(playerCount: number): boolean {
  return playerCount >= MIN_QSE_PODIUM_PLAYERS;
}

export function cleanCharacter(text: string): string {
  return text.trim().replace(/\s+/g, ' ').slice(0, MAX_QSE_CHARACTER_LENGTH);
}

/**
 * QSE-01.2: começa o jogo. Com personagens do dicionário, já vai para a distribuição;
 * com personagens escritos pelos jogadores, começa pela escrita.
 */
export function createQse(
  options: {
    players: readonly QsePlayer[];
    source: QseSource;
    turnSeconds: QseTurnSeconds;
    finish?: QseFinish;
    /** Só vale com `jogadores` (QSE-02.3). */
    showWritten?: boolean;
    recipient?: QseRecipient;
    /** Obrigatório com `dicionario`: um personagem por jogador, na ordem da roda. */
    characters?: readonly string[];
    /** Partida offline: só no celular do host (RF-14.16). */
    oneDevice?: boolean;
  },
  random: Random = Math.random,
): QseState {
  const { players, source, turnSeconds, recipient = 'order' } = options;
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
    finish: options.finish === 'podio' && canOfferPodium(players.length) ? 'podio' : 'ultimo',
    ...(options.oneDevice ? { oneDevice: true } : {}),
    ...(source === 'jogadores' &&
      options.showWritten &&
      recipient !== 'hidden' && {
        showWritten: true,
      }),
    ...(source === 'jogadores' &&
      recipient !== 'order' && {
        assignment: {
          mode: recipient,
          circle: shuffle(
            players.map(({ id }) => id),
            random,
          ),
        },
      }),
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

/** QSE-02.1: cada jogador tem um destinatário, sem mudar a ordem das vezes. */
function targetIdOf(state: QseState, writer: number): number {
  const circle = state.assignment?.circle;
  if (!circle) return state.players[(writer + 1) % state.players.length].id;
  const position = circle.indexOf(state.players[writer].id);
  return circle[(position + 1) % circle.length];
}

/** Quem ainda não escreveu, na ordem da roda. */
export function pendingWriters(state: QseState): QsePlayer[] {
  if (state.phase !== 'escrever') return [];
  return state.players.filter((_, i) => !state.characters[targetIdOf(state, i)]);
}

/** QSE-02.1: para quem `writerId` ainda precisa escrever; sem ele, o primeiro que falta. */
export function writingPair(
  state: QseState,
  writerId = pendingWriters(state)[0]?.id,
): { writer: QsePlayer; target: QsePlayer } | null {
  const writer = pendingWriters(state).find(({ id }) => id === writerId);
  if (!writer) return null;
  const targetId = targetIdOf(state, state.players.indexOf(writer));
  const target = state.players.find(({ id }) => id === targetId);
  return target ? { writer, target } : null;
}

/**
 * QSE-02.2 e QSE-07.3: guarda o personagem escrito, em qualquer ordem; o último que faltava abre
 * a distribuição.
 */
export function writeCharacter(state: QseState, text: string, writerId?: number): QseState {
  const pair = writingPair(state, writerId);
  const clean = cleanCharacter(text);
  if (!pair || !clean) return state;
  const next = { ...state, characters: { ...state.characters, [pair.target.id]: clean } };
  const [missing] = pendingWriters(next);
  return missing
    ? { ...next, step: state.players.indexOf(missing) }
    : { ...next, phase: 'distribuir', step: 0 };
}

/** `character` é `null` para quem não pode ver o próprio personagem. */
export type QseWritten = { player: QsePlayer; character: string | null };

/**
 * QSE-02.3: os personagens já escolhidos, na ordem da roda, para quem escreve não repetir. Os de
 * `hidden` nunca saem daqui, nem se já foram escritos. `null` fora da escrita ou com a opção
 * desligada.
 */
export function writtenCharacters(state: QseState, hidden: readonly number[]): QseWritten[] | null {
  if (state.phase !== 'escrever' || !state.showWritten || state.assignment?.mode === 'hidden') {
    return null;
  }
  return state.players.flatMap((player): QseWritten[] => {
    if (hidden.includes(player.id)) return [{ player, character: null }];
    const character = state.characters[player.id];
    return character ? [{ player, character }] : [];
  });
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
  return { ...state, phase: 'jogo', step: 0, turn: 0, round: 1, moves: state.moves + 1 };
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

/** QSE-04.8: quem recebe a vez se ela passar agora. `null` na última vez do jogo (QSE-05.3). */
export function nextQsePlayer(state: QseState): QsePlayer | null {
  return state.phase === 'jogo' ? currentQsePlayer(advance(state)) : null;
}

/** QSE-04.6: volta da roda em andamento. */
export function qseRound(state: QseState): number {
  return state.round ?? 1;
}

/** QSE-04.7: soma o tempo usado por quem está na vez. */
export function addQseTime(state: QseState, ms: number): QseState {
  const player = currentQsePlayer(state);
  if (!player || !(ms > 0)) return state;
  const used = (state.times?.[player.id] ?? 0) + Math.round(ms);
  return { ...state, times: { ...state.times, [player.id]: used } };
}

const podiumDone = (state: QseState) => state.finish === 'podio' && state.guessed.length >= PODIUM;

/** QSE-05.3: já há 3 acertos, e o jogo acaba quando a rodada acabar. */
export function isLastQseRound(state: QseState): boolean {
  return state.phase === 'jogo' && podiumDone(state);
}

/** Passa a vez ao seguinte, troca a rodada no fim da volta e acaba o jogo na hora certa. */
function advance(state: QseState): QseState {
  const turn = nextTurn(state, state.turn, state.guessed);
  const newRound = turn <= state.turn;
  const moves = state.moves + 1;
  const left = state.players.length - state.guessed.length;
  // No pódio, quem ainda vai jogar na rodada pode entrar nele pelo tempo, mesmo sendo o último.
  const over = podiumDone(state) ? newRound || left === 0 : left <= 1;
  if (over) return { ...state, phase: 'fim', moves };
  return { ...state, turn, moves, round: qseRound(state) + (newRound ? 1 : 0) };
}

/** QSE-04.2 e QSE-04.3: resposta "não" ou palpite errado passam a vez. */
export function passQseTurn(state: QseState): QseState {
  return state.phase === 'jogo' ? advance(state) : state;
}

/** QSE-04.4: palpite certo. Quem está na vez sai da roda e a vez passa ao seguinte. */
export function markQseGuessed(state: QseState): QseState {
  const player = currentQsePlayer(state);
  if (!player) return state;
  return advance({
    ...state,
    guessed: [...state.guessed, player.id],
    guessedRounds: { ...state.guessedRounds, [player.id]: qseRound(state) },
  });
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
  /** `null`: não acertou, no jogo que acaba com 3 acertos (QSE-05.3). */
  position: number | null;
  player: QsePlayer;
  character: string;
  /** O último, que não acertou (QSE-05.1). */
  lost: boolean;
  /** Rodada do acerto e tempo total em segundos. Ausentes para quem não acertou. */
  round?: number;
  seconds?: number;
};

/** "Rodada 3 · 1:42", ou `null` sem esses dados (não acertou ou jogo salvo antes deles). */
export function qseGuessDetail(round?: number, seconds?: number): string | null {
  return round === undefined || seconds === undefined
    ? null
    : `Rodada ${round} · ${formatSeconds(seconds)}`;
}

/** Tempo total em segundos inteiros, como aparece na tela: o desempate vê o mesmo que o grupo. */
const usedSeconds = (state: QseState, id: number) => Math.floor((state.times?.[id] ?? 0) / 1000);

/**
 * QSE-05.1: na frente, quem acertou numa rodada anterior; na mesma rodada, quem usou menos tempo;
 * no empate, a ordem de acerto (a ordenação é estável).
 */
export function qsePlacement(state: QseState): QsePlacement[] {
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const rows: QsePlacement[] = [...state.guessed]
    .sort(
      (a, b) =>
        // Acertos salvos antes de o app contar rodadas vieram antes de todos os outros.
        (state.guessedRounds?.[a] ?? 0) - (state.guessedRounds?.[b] ?? 0) ||
        usedSeconds(state, a) - usedSeconds(state, b),
    )
    .map((id, i) => {
      const round = state.guessedRounds?.[id];
      return {
        position: i + 1,
        player: byId.get(id) as QsePlayer,
        character: state.characters[id] ?? '',
        lost: false,
        ...(round !== undefined && { round, seconds: usedSeconds(state, id) }),
      };
    });
  if (state.phase !== 'fim') return rows;
  const lost = state.finish !== 'podio';
  playersInPlay(state).forEach((player) =>
    rows.push({
      position: lost ? rows.length + 1 : null,
      player,
      character: state.characters[player.id] ?? '',
      lost,
    }),
  );
  return rows;
}
