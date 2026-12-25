/**
 * Jogo Impostor (docs/requisitos/jogos/impostor.md, IMP-01 a IMP-09).
 * TypeScript puro: sem dependência de React Native ou do banco.
 *
 * O estado inteiro da partida é serializável em JSON, para ser salvo a cada passo
 * (IMP-08.1). Toda mudança devolve um estado novo.
 */

import type { OneDevice } from './online/one-device';
import type { Random } from './random';
import type { PlayerId } from './teams';

export type WordSource = 'master' | 'players' | 'dictionary';
export type VoteMode = 'open' | 'closed';
/**
 * IMP-01.10: rodada única, várias rodadas ou dinâmica (várias rodadas em que o grupo
 * decide, entre uma e outra, se quer mais uma).
 */
export type GameLength = 'single' | 'multi' | 'dynamic';

/** IMP-01.10: a duração tem mais de uma rodada de dicas ("Várias rodadas" ou "Dinâmica"). */
export function hasManyRounds(length: GameLength): boolean {
  return length !== 'single';
}

/** Configuração da partida, definida antes de começar (IMP-01). */
export type ImpostorConfig = {
  /** IMP-01.1: quem informa a palavra. */
  wordSource: WordSource;
  /** IMP-01.1: jogador da sessão que conduz o jogo e não participa (modo mestre). */
  masterId: PlayerId | null;
  /** IMP-01.11: categoria do dicionário (RF-08); `null` = todas, sorteada ao acaso. */
  dictionaryCategory: string | null;
  /** IMP-01.10: dinâmica (padrão), rodada única ou várias rodadas. */
  length: GameLength;
  /** IMP-01.2: na rodada única, no máximo 2, e 2 só com 7 ou mais participantes. */
  impostorCount: number;
  /** IMP-01.3 */
  impostorGetsHint: boolean;
  /** IMP-01.4 */
  impostorCanGuess: boolean;
  /** IMP-01.5 */
  voting: VoteMode;
  /** IMP-01.6: timer da rodada de dicas, em segundos. */
  timer: { enabled: boolean; seconds: number };
  /** IMP-01.7: pontos para cada jogador do lado vencedor. */
  points: { innocents: number; impostors: number };
  /**
   * IMP-01.12: só com a origem "Dicionário". A rodada mostra as palavras possíveis
   * (as da categoria da palavra sorteada) e o palpite é escolhido nessa lista.
   */
  wordList: boolean;
} & OneDevice;

export const DEFAULT_IMPOSTOR_CONFIG: ImpostorConfig = {
  wordSource: 'dictionary',
  masterId: null,
  dictionaryCategory: null,
  length: 'dynamic',
  impostorCount: 1,
  impostorGetsHint: true,
  impostorCanGuess: true,
  voting: 'open',
  timer: { enabled: true, seconds: 120 },
  points: { innocents: 1, impostors: 2 },
  wordList: false,
};

/**
 * Configuração do Impostor guardada num preset (RF-10.9): a mesma da partida, sem o
 * mestre, que depende de quem está na sessão, e sem o modo (offline ou online), escolhidos ao
 * começar.
 */
export type ImpostorPresetConfig = Omit<ImpostorConfig, 'masterId' | 'oneDevice'>;

/** Categoria do dicionário com os lugares do preset de exemplo "Local secreto" (LOC-09). */
export const SECRET_PLACE_CATEGORY = 'Lugares';

/** LOC-09: a configuração é a do Local secreto: um lugar do dicionário, com a lista à vista de todos. */
export function isSecretPlace(
  config: Pick<ImpostorConfig, 'wordSource' | 'dictionaryCategory' | 'wordList'>,
): boolean {
  return (
    config.wordSource === 'dictionary' &&
    config.wordList &&
    config.dictionaryCategory === SECRET_PLACE_CATEGORY
  );
}

/**
 * RF-10.9: um preset do Impostor com a lista de palavras possíveis (IMP-01.12), como o
 * Local secreto (LOC-09), pede pelo menos 4 jogadores; os outros, 3 (IMP-01.8).
 */
export const MIN_WORD_LIST_PRESET_PLAYERS = 4;

export function minPlayersForPreset(config: Pick<ImpostorConfig, 'wordList'>): number {
  return config.wordList ? MIN_WORD_LIST_PRESET_PLAYERS : MIN_PARTICIPANTS;
}

/** IMP-01.8: mínimo de participantes (o mestre não conta). */
export const MIN_PARTICIPANTS = 3;
export const MAX_POINTS = 99;
export const TIMER_STEP_SECONDS = 30;
export const MIN_TIMER_SECONDS = 30;
export const MAX_TIMER_SECONDS = 900;
/** IMP-01.2: a rodada única aceita 2 impostores a partir deste número de participantes. */
export const MIN_PARTICIPANTS_FOR_TWO_IN_SINGLE = 7;
export const MAX_WORD_LENGTH = 40;
export const MAX_HINT_LENGTH = 60;

/** Quem joga a partida: os jogadores da sessão, menos o mestre (IMP-01.1). */
export function participantsOf(players: readonly PlayerId[], config: ImpostorConfig): PlayerId[] {
  if (config.wordSource !== 'master') return [...players];
  return players.filter((id) => id !== config.masterId);
}

/** IMP-01.2: no início, os impostores precisam ser menos que os inocentes. */
export function maxImpostors(participantCount: number): number {
  return Math.max(1, Math.floor((participantCount - 1) / 2));
}

/** IMP-01.2: maior número de impostores para a duração escolhida. */
export function maxImpostorsFor(config: Pick<ImpostorConfig, 'length'>, participantCount: number) {
  if (hasManyRounds(config.length)) return maxImpostors(participantCount);
  return participantCount >= MIN_PARTICIPANTS_FOR_TWO_IN_SINGLE ? 2 : 1;
}

/**
 * Número de impostores que a partida terá de fato. Na rodada única, o valor salvo é
 * limitado ao permitido (IMP-01.2); nas várias rodadas, `validateConfig` confere.
 */
export function impostorCountOf(config: ImpostorConfig, participantCount: number): number {
  if (hasManyRounds(config.length)) return config.impostorCount;
  return Math.max(1, Math.min(config.impostorCount, maxImpostorsFor(config, participantCount)));
}

/** IMP-01.8: o jogo só aparece no menu com participantes suficientes. */
export function canOfferImpostor(playerCount: number): boolean {
  return playerCount >= MIN_PARTICIPANTS;
}

/**
 * Ajusta uma configuração salva (IMP-01.9) aos jogadores atuais da sessão:
 * o mestre que saiu da sessão deixa de ser mestre e o número de impostores
 * fica dentro do permitido.
 */
export function normalizeConfig(
  saved: Partial<ImpostorConfig> | null | undefined,
  players: readonly PlayerId[],
): ImpostorConfig {
  const config = withDefaults(saved);
  if (config.masterId != null && !players.includes(config.masterId)) config.masterId = null;
  const participants = participantsOf(players, config).length;
  config.impostorCount = clamp(config.impostorCount, 1, maxImpostors(participants));
  return config;
}

/** Completa uma configuração salva com o padrão e põe os números dentro dos limites. */
function withDefaults(saved: Partial<ImpostorConfig> | null | undefined): ImpostorConfig {
  const config: ImpostorConfig = {
    ...DEFAULT_IMPOSTOR_CONFIG,
    ...saved,
    timer: { ...DEFAULT_IMPOSTOR_CONFIG.timer, ...saved?.timer },
    points: { ...DEFAULT_IMPOSTOR_CONFIG.points, ...saved?.points },
  };
  if (!WORD_SOURCES.includes(config.wordSource)) {
    config.wordSource = DEFAULT_IMPOSTOR_CONFIG.wordSource;
  }
  config.length = lengthOf(saved);
  if (config.voting !== 'closed') config.voting = 'open';
  if (typeof config.dictionaryCategory !== 'string') config.dictionaryCategory = null;
  if (config.wordSource !== 'dictionary') config.wordList = false;
  config.impostorGetsHint = config.impostorGetsHint !== false;
  config.impostorCanGuess = config.impostorCanGuess !== false;
  config.wordList = config.wordList === true;
  config.timer.enabled = config.timer.enabled !== false;
  config.timer.seconds = clamp(config.timer.seconds, MIN_TIMER_SECONDS, MAX_TIMER_SECONDS);
  config.points.innocents = clamp(config.points.innocents, 0, MAX_POINTS);
  config.points.impostors = clamp(config.points.impostors, 0, MAX_POINTS);
  return config;
}

const WORD_SOURCES: readonly WordSource[] = ['master', 'players', 'dictionary'];

/**
 * Duração salva ou importada. O QR code de preset grava a "Dinâmica" como "Várias rodadas"
 * com `dynamic: true`, para que um app antigo a leia como "Várias rodadas" (IMP-01.10).
 */
function lengthOf(saved: Partial<ImpostorConfig> | null | undefined): GameLength {
  const length = saved?.length;
  if (length === 'dynamic') return 'dynamic';
  if (length === 'multi') return (saved as SharedLength).dynamic === true ? 'dynamic' : 'multi';
  if (length === 'single') return 'single';
  return DEFAULT_IMPOSTOR_CONFIG.length;
}

type SharedLength = { dynamic?: unknown };

/**
 * Configuração do Impostor como vai no QR code de preset (RF-10.7): a "Dinâmica" vira
 * "Várias rodadas" com `dynamic: true` (IMP-01.10).
 */
export function sharedImpostorConfig(
  config: ImpostorPresetConfig,
): ImpostorPresetConfig & { dynamic?: true } {
  if (config.length !== 'dynamic') return config;
  return { ...config, length: 'multi', dynamic: true };
}

/**
 * RF-10.9: maior número de impostores num preset, que não sabe quantos vão jogar. Ao
 * começar, o número é ajustado aos jogadores (IMP-01.2).
 */
export function maxPresetImpostors(length: GameLength): number {
  return hasManyRounds(length) ? MAX_PRESET_IMPOSTORS_MULTI : 2;
}

export const MAX_PRESET_IMPOSTORS_MULTI = 5;

/** RF-10.9: configuração do Impostor de um preset salvo ou importado, sem o mestre. */
export function normalizePresetImpostorConfig(
  saved: Partial<ImpostorConfig> | null | undefined,
): ImpostorPresetConfig {
  const { masterId, oneDevice, ...withMaster } = withDefaults(saved);
  const { dynamic, ...config } = withMaster as ImpostorPresetConfig & SharedLength;
  config.impostorCount = clamp(config.impostorCount, 1, maxPresetImpostors(config.length));
  return config;
}

export type ConfigError = 'missingMaster' | 'tooFewParticipants' | 'tooManyImpostors';

export const configErrorMessage: Record<ConfigError, string> = {
  missingMaster: 'Escolha quem vai ser o mestre.',
  tooFewParticipants: `São precisos pelo menos ${MIN_PARTICIPANTS} jogadores participando (o mestre não conta).`,
  tooManyImpostors: 'Os impostores precisam ser menos que os inocentes.',
};

/** Confere a configuração contra os jogadores da sessão. `null` = pode começar. */
export function validateConfig(
  config: ImpostorConfig,
  players: readonly PlayerId[],
): ConfigError | null {
  if (
    config.wordSource === 'master' &&
    (config.masterId == null || !players.includes(config.masterId))
  ) {
    return 'missingMaster';
  }
  const participants = participantsOf(players, config).length;
  if (participants < MIN_PARTICIPANTS) return 'tooFewParticipants';
  const impostors = impostorCountOf(config, participants);
  if (impostors < 1 || impostors >= participants - impostors) return 'tooManyImpostors';
  return null;
}

export type SecretWord = {
  text: string;
  hint: string;
  /** IMP-03.3: autor da palavra, que nunca pode ser impostor. `null` no modo mestre. */
  authorId: PlayerId | null;
};

export type WordError = 'emptyWord' | 'emptyHint';

export const wordErrorMessage: Record<WordError, string> = {
  emptyWord: 'Escreva a palavra secreta.',
  emptyHint: 'Escreva a dica para o impostor.',
};

/** Palavra e dica limpas. A dica é obrigatória quando o impostor a recebe (IMP-01.3). */
export function prepareWord(
  config: ImpostorConfig,
  text: string,
  hint: string,
  authorId: PlayerId | null = null,
): { ok: true; word: SecretWord } | { ok: false; error: WordError } {
  const word = text.trim().replace(/\s+/g, ' ');
  const cleanHint = hint.trim().replace(/\s+/g, ' ');
  if (!word) return { ok: false, error: 'emptyWord' };
  if (config.impostorGetsHint && !cleanHint) return { ok: false, error: 'emptyHint' };
  return { ok: true, word: { text: word, hint: cleanHint, authorId } };
}

export type WinReason =
  /** IMP-06.1 */
  | 'allImpostorsEliminated'
  /** IMP-06.2 */
  | 'impostorsOutnumber'
  /** IMP-06.2 e IMP-04.5 */
  | 'wordGuessed'
  /** IMP-06.6 */
  | 'impostorEscaped'
  /** IMP-01.10: na duração dinâmica, o grupo encerrou entre as rodadas. */
  | 'groupEnded';

export type ImpostorResult = {
  /** IMP-06.5: a vitória é por lado. */
  winner: 'impostors' | 'innocents';
  reason: WinReason;
  /** Impostor que acertou a palavra, quando o motivo é `wordGuessed`. */
  guesserId?: PlayerId;
};

export type ImpostorPhase =
  /** IMP-02: passa e repassa para cada participante ver o seu papel. */
  | 'distribution'
  /** IMP-04 e IMP-05.1: rodada de dicas e votação aberta. */
  | 'round'
  /** IMP-05.2: votação fechada, passa e repassa entre quem está no jogo. */
  | 'voting'
  /** IMP-05.4: um impostor eliminado vai tentar adivinhar a palavra. */
  | 'guess'
  | 'finished';

/**
 * Aviso mostrado depois de uma eliminação (IMP-05.4) ou de um palpite errado
 * durante a rodada (IMP-04.5), antes de seguir o jogo.
 */
export type ImpostorNotice = {
  via: 'vote' | 'guess';
  /** Eliminado; `null` quando ninguém saiu na votação. */
  playerId: PlayerId | null;
  wasImpostor: boolean;
};

export type ImpostorGame = {
  config: ImpostorConfig;
  /** Participantes na ordem da sessão; o mestre não entra (IMP-01.1). */
  participants: PlayerId[];
  word: SecretWord;
  impostors: PlayerId[];
  phase: ImpostorPhase;
  /** IMP-02.2: quantos participantes já viram e confirmaram o seu papel. */
  revealed: number;
  /**
   * Quem já viu o papel, na ordem em que confirmou. No modo online (IMP-10.1) a ordem não é a
   * da sessão. Partidas salvas antes do campo usam os `revealed` primeiros participantes.
   */
  seen?: PlayerId[];
  /** Rodada atual, a partir de 1. */
  round: number;
  eliminated: PlayerId[];
  /** Impostor eliminado que vai dar o palpite (fase `guess`). */
  guessingId: PlayerId | null;
  /**
   * IMP-10.8: palpite no aparelho do impostor. Sem `text`, o host espera o palpite; com ele, o
   * grupo decide se acertou. Na fase `guess`, só existe depois de um palpite que não bateu.
   */
  pendingGuess?: { playerId: PlayerId; text: string | null };
  /** IMP-04.1: quem começa a rodada de dicas atual. */
  starterId: PlayerId | null;
  /** Aviso pendente da última eliminação, até o grupo seguir (`dismissNotice`). */
  notice: ImpostorNotice | null;
  result: ImpostorResult | null;
  /** Nomes no início da partida, para quem sair da sessão continuar legível. */
  names?: Record<PlayerId, string>;
  /** IMP-05.2: votos secretos já registrados na votação fechada (eleitor → votado). */
  ballots?: Record<PlayerId, PlayerId> | null;
  /** IMP-06.4: estado antes da última eliminação ou resposta de palpite (um nível). */
  previous?: ImpostorGame | null;
  /** IMP-08.1: tempo que faltava no timer da rodada, para retomar pausado. */
  timer?: { round: number; leftMs: number } | null;
  /**
   * IMP-01.12: palavras possíveis (a categoria da palavra no começo da partida), em
   * ordem alfabética. `null` sem a opção.
   */
  wordList?: { category: string; words: string[] } | null;
};

/** IMP-01.12: palavras possíveis em ordem alfabética, sem repetir, com a sorteada. */
export function buildWordList(
  category: string,
  words: readonly string[],
  secret: string,
): { category: string; words: string[] } {
  const unique = new Map<string, string>();
  for (const w of [...words, secret]) unique.set(w.toLocaleLowerCase('pt-BR'), w);
  return {
    category,
    words: [...unique.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  };
}

/** IMP-01.12: o palpite escolhido na lista é a palavra secreta? Sem acento nem maiúscula. */
export function isCorrectGuess(game: ImpostorGame, guess: string): boolean {
  return guess.localeCompare(game.word.text, 'pt-BR', { sensitivity: 'base' }) === 0;
}

/** Sorteia os impostores, nunca o autor da palavra (IMP-02.1, IMP-03.3). */
export function drawImpostors(
  participants: readonly PlayerId[],
  count: number,
  random: Random,
  excluded: PlayerId | null = null,
): PlayerId[] {
  const pool = participants.filter((id) => id !== excluded);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = new Set(pool.slice(0, count));
  // Mantém a ordem da sessão para não revelar nada pela ordem da lista.
  return participants.filter((id) => chosen.has(id));
}

/** Começa a partida: sorteia os impostores e abre a distribuição secreta (IMP-02). */
export function createGame(setup: {
  config: ImpostorConfig;
  players: readonly PlayerId[];
  word: SecretWord;
  random: Random;
  names?: Record<PlayerId, string>;
  /** IMP-01.12 */
  wordList?: { category: string; words: string[] } | null;
}): { ok: true; game: ImpostorGame } | { ok: false; error: ConfigError } {
  const { config, players, word, random } = setup;
  const error = validateConfig(config, players);
  if (error) return { ok: false, error };
  const participants = participantsOf(players, config);
  const count = impostorCountOf(config, participants.length);
  // O autor que saiu da sessão não está entre os participantes (IMP-03.8): nada a excluir.
  const eligible = participants.filter((id) => id !== word.authorId).length;
  if (eligible < count) return { ok: false, error: 'tooManyImpostors' };
  return {
    ok: true,
    game: {
      config: { ...config, impostorCount: count },
      participants,
      word,
      impostors: drawImpostors(participants, count, random, word.authorId),
      phase: 'distribution',
      revealed: 0,
      round: 1,
      eliminated: [],
      guessingId: null,
      starterId: null,
      notice: null,
      result: null,
      names: setup.names,
      ballots: null,
      previous: null,
      timer: null,
      wordList: config.wordList ? (setup.wordList ?? null) : null,
    },
  };
}

export function isImpostor(game: ImpostorGame, playerId: PlayerId): boolean {
  return game.impostors.includes(playerId);
}

/** Participantes que já viram o papel (IMP-02.2, IMP-10.1). */
export function seenOf(game: ImpostorGame): PlayerId[] {
  return game.seen ?? game.participants.slice(0, game.revealed);
}

/**
 * Quem deve receber o celular na distribuição (IMP-02.2), ou `null` se acabou. `skip` são os
 * jogadores que veem o papel no próprio aparelho (IMP-10.1).
 */
export function nextToReveal(game: ImpostorGame, skip: readonly PlayerId[] = []): PlayerId | null {
  if (game.phase !== 'distribution') return null;
  const seen = seenOf(game);
  return game.participants.find((id) => !seen.includes(id) && !skip.includes(id)) ?? null;
}

/** Quem ainda não viu o papel (IMP-02.2). */
export function pendingReveals(game: ImpostorGame): PlayerId[] {
  if (game.phase !== 'distribution') return [];
  const seen = seenOf(game);
  return game.participants.filter((id) => !seen.includes(id));
}

export type Reveal =
  | { role: 'innocent'; word: string }
  /** IMP-02.3: o impostor não sabe quem são os outros. */
  | { role: 'impostor'; hint: string | null };

/** O que a tela de revelação mostra para o jogador (IMP-02.2, passo 3). */
export function revealFor(game: ImpostorGame, playerId: PlayerId): Reveal {
  if (isImpostor(game, playerId)) {
    return { role: 'impostor', hint: game.config.impostorGetsHint ? game.word.hint : null };
  }
  return { role: 'innocent', word: game.word.text };
}

/**
 * "Confirmar" na tela de revelação (IMP-02.2, passo 4): passa para o próximo.
 * Depois do último, começa a rodada de dicas. Não há como voltar (IMP-02.4).
 */
export function confirmReveal(
  game: ImpostorGame,
  random: Random,
  playerId: PlayerId | null = nextToReveal(game),
): ImpostorGame {
  if (playerId == null || !pendingReveals(game).includes(playerId)) return game;
  const seen = [...seenOf(game), playerId];
  const revealed = seen.length;
  if (revealed < game.participants.length) return { ...game, seen, revealed };
  return { ...game, seen, revealed, phase: 'round', starterId: drawStarter(game, random) };
}

/** IMP-04.1: sorteia quem começa a rodada entre quem ainda está no jogo. */
export function drawStarter(game: ImpostorGame, random: Random): PlayerId | null {
  const alive = aliveOf(game);
  if (alive.length === 0) return null;
  return alive[Math.min(alive.length - 1, Math.floor(random() * alive.length))];
}

/** Nova rodada de dicas (IMP-04), com novo sorteio de quem começa. */
function nextRound(game: ImpostorGame, random: Random): ImpostorGame {
  const next = { ...game, phase: 'round' as const, round: game.round + 1, guessingId: null };
  return { ...next, starterId: drawStarter(next, random) };
}

/** O grupo viu o aviso de eliminação e segue o jogo. */
export function dismissNotice(game: ImpostorGame): ImpostorGame {
  return game.notice ? { ...game, notice: null } : game;
}

export function aliveOf(game: ImpostorGame): PlayerId[] {
  return game.participants.filter((id) => !game.eliminated.includes(id));
}

/**
 * Condições de vitória do modo várias rodadas (IMP-06.1, IMP-06.2), olhando só
 * quem ainda está no jogo. `null` = o jogo continua.
 */
export function checkWinner(game: ImpostorGame): ImpostorResult | null {
  const alive = aliveOf(game);
  const impostors = alive.filter((id) => isImpostor(game, id)).length;
  const innocents = alive.length - impostors;
  if (impostors === 0) return { winner: 'innocents', reason: 'allImpostorsEliminated' };
  if (impostors >= innocents) return { winner: 'impostors', reason: 'impostorsOutnumber' };
  return null;
}

function finish(game: ImpostorGame, result: ImpostorResult): ImpostorGame {
  return { ...game, phase: 'finished', guessingId: null, result };
}

/** Depois de um impostor sair sem acertar a palavra: fim ou próxima rodada. */
function afterImpostorOut(game: ImpostorGame, random: Random): ImpostorGame {
  const cleared = { ...game, guessingId: null };
  if (game.config.length === 'single') {
    return finish(cleared, { winner: 'innocents', reason: 'allImpostorsEliminated' });
  }
  const result = checkWinner(cleared);
  return result ? finish(cleared, result) : nextRound(cleared, random);
}

/**
 * Resultado da votação (IMP-05): o eliminado, ou `null` se ninguém saiu
 * (empate na fechada ou "ninguém" na aberta).
 */
/** Guarda o estado anterior como único nível de desfazer (IMP-06.4). */
function withUndo(before: ImpostorGame, after: ImpostorGame): ImpostorGame {
  if (after === before) return before;
  return { ...after, previous: { ...before, previous: null } };
}

/**
 * IMP-01.10: na duração dinâmica, depois de uma votação (ou palpite errado) que não terminou
 * o jogo, o app pergunta "Mais uma rodada?" na tela do aviso.
 */
export function asksForAnotherRound(game: ImpostorGame): boolean {
  return game.config.length === 'dynamic' && game.phase === 'round' && game.notice != null;
}

/**
 * IMP-01.10: "Encerrar" no "Mais uma rodada?": os impostores vencem. Desfazer (IMP-06.4)
 * volta para a pergunta. "Mais uma rodada" é `dismissNotice`.
 */
export function endByGroup(game: ImpostorGame): ImpostorGame {
  if (!asksForAnotherRound(game)) return game;
  // A rodada seguinte não chegou a começar.
  const ended = { ...game, round: game.round - 1, starterId: null, notice: null };
  return withUndo(game, finish(ended, { winner: 'impostors', reason: 'groupEnded' }));
}

/** IMP-06.4: volta para antes da última eliminação ou resposta de palpite. */
export function undo(game: ImpostorGame): ImpostorGame {
  if (!game.previous) return game;
  // O tempo do timer não volta: ele continua de onde parou.
  return { ...game.previous, previous: null, timer: game.timer ?? null };
}

export function canUndo(game: ImpostorGame): boolean {
  return !!game.previous;
}

/** O que o "Desfazer" vai desfazer (IMP-06.4), comparando com o estado guardado. */
export function undoLabel(game: ImpostorGame): string {
  if (!game.previous) return 'Desfazer';
  if (game.result?.reason === 'groupEnded') return 'Desfazer fim da partida';
  // O palpite certo pode vir direto da rodada, sem passar pela fase `guess` (IMP-04.5).
  if (game.previous.phase === 'guess' || game.result?.reason === 'wordGuessed') {
    return 'Desfazer resposta do palpite';
  }
  return game.previous.eliminated.length !== game.eliminated.length
    ? 'Desfazer eliminação'
    : 'Desfazer votação';
}

export function applyVote(
  game: ImpostorGame,
  eliminatedId: PlayerId | null,
  random: Random,
): ImpostorGame {
  if (game.phase !== 'round' || game.pendingGuess) return game;
  return withUndo(game, voteOutcome(game, eliminatedId, random));
}

function voteOutcome(
  game: ImpostorGame,
  eliminatedId: PlayerId | null,
  random: Random,
): ImpostorGame {
  const single = game.config.length === 'single';
  if (eliminatedId == null || !aliveOf(game).includes(eliminatedId)) {
    const notice: ImpostorNotice = { via: 'vote', playerId: null, wasImpostor: false };
    // IMP-06.6: na rodada única, ninguém eliminado = o impostor escapou.
    if (single)
      return finish({ ...game, notice }, { winner: 'impostors', reason: 'impostorEscaped' });
    return nextRound({ ...game, notice }, random);
  }
  const wasImpostor = isImpostor(game, eliminatedId);
  const next: ImpostorGame = {
    ...game,
    eliminated: [...game.eliminated, eliminatedId],
    notice: { via: 'vote', playerId: eliminatedId, wasImpostor },
  };
  if (!wasImpostor) {
    // IMP-05.4 e IMP-06.6: inocente eliminado.
    if (single) return finish(next, { winner: 'impostors', reason: 'impostorEscaped' });
    const result = checkWinner(next);
    return result ? finish(next, result) : nextRound(next, random);
  }
  // IMP-05.4: impostor eliminado pode tentar adivinhar.
  if (game.config.impostorCanGuess) return { ...next, phase: 'guess', guessingId: eliminatedId };
  return afterImpostorOut(next, random);
}

/** "O impostor acertou a palavra?" depois de ser eliminado (IMP-05.4). */
export function answerGuess(game: ImpostorGame, correct: boolean, random: Random): ImpostorGame {
  if (game.phase !== 'guess' || game.guessingId == null) return game;
  // A tela de eliminação já mostrou o aviso junto com a pergunta.
  const answered = { ...withoutPendingGuess(game), notice: null };
  if (correct) {
    return withUndo(
      game,
      finish(answered, { winner: 'impostors', reason: 'wordGuessed', guesserId: game.guessingId }),
    );
  }
  const next = afterImpostorOut(answered, random);
  // IMP-01.10: na duração dinâmica, o aviso fica se o jogo segue, para a tela perguntar
  // "Mais uma rodada?".
  const keepNotice = game.config.length === 'dynamic' && next.phase === 'round';
  return withUndo(game, keepNotice ? { ...next, notice: game.notice } : next);
}

function withoutPendingGuess(game: ImpostorGame): ImpostorGame {
  const { pendingGuess, ...rest } = game;
  return rest;
}

/**
 * IMP-10.8: o jogador pode arriscar a palavra agora, no próprio aparelho? Só um impostor ainda no
 * jogo, durante a rodada de dicas e com IMP-01.4 ligada.
 */
export function canRiskGuess(game: ImpostorGame, playerId: PlayerId): boolean {
  return (
    game.phase === 'round' &&
    !game.notice &&
    !game.pendingGuess &&
    game.config.impostorCanGuess &&
    isImpostor(game, playerId) &&
    aliveOf(game).includes(playerId)
  );
}

/** IMP-10.8: "Arriscar a palavra": o impostor se revela e o host espera o palpite dele. */
export function riskGuess(game: ImpostorGame, playerId: PlayerId): ImpostorGame {
  if (!canRiskGuess(game, playerId)) return game;
  return { ...game, pendingGuess: { playerId, text: null } };
}

/** Impostor que está dando o palpite agora: o eliminado (IMP-05.4) ou quem arriscou (IMP-10.8). */
export function guesserOf(game: ImpostorGame): PlayerId | null {
  if (game.phase === 'guess') return game.guessingId;
  return game.phase === 'round' ? (game.pendingGuess?.playerId ?? null) : null;
}

/**
 * IMP-10.8: palpite digitado no aparelho; `null` = "Não vou tentar", que conta como erro. O app
 * confere sozinho quando bate ou quando foi escolhido na lista (IMP-01.12). Senão, fica para o
 * grupo decidir, porque pode ser só erro de digitação.
 */
export function submitGuess(
  game: ImpostorGame,
  playerId: PlayerId,
  text: string | null,
  random: Random,
): ImpostorGame {
  if (guesserOf(game) !== playerId || game.pendingGuess?.text) return game;
  const guess = text?.trim().replace(/\s+/g, ' ');
  if (guess === '') return game;
  const correct = guess !== undefined && isCorrectGuess(game, guess);
  if (guess !== undefined && !correct && !game.wordList?.words.includes(guess)) {
    return { ...game, pendingGuess: { playerId, text: guess } };
  }
  if (game.phase === 'guess') return answerGuess(game, correct, random);
  const outcome = guessDuringRound(game, playerId, correct, random);
  return outcome.ok ? outcome.game : game;
}

export type GuessError = 'notAllowed' | 'notImpostor';

/**
 * "Impostor vai adivinhar" durante a rodada (IMP-04.5). O app confere se o
 * jogador é mesmo impostor; se não for, nada muda. Errar elimina o impostor.
 */
export function guessDuringRound(
  game: ImpostorGame,
  playerId: PlayerId,
  correct: boolean,
  random: Random,
): { ok: true; game: ImpostorGame } | { ok: false; error: GuessError } {
  if (game.phase !== 'round' || !game.config.impostorCanGuess)
    return { ok: false, error: 'notAllowed' };
  if (!isImpostor(game, playerId) || game.eliminated.includes(playerId)) {
    return { ok: false, error: 'notImpostor' };
  }
  const base = withoutPendingGuess(game);
  if (correct) {
    return {
      ok: true,
      game: withUndo(
        game,
        finish(base, { winner: 'impostors', reason: 'wordGuessed', guesserId: playerId }),
      ),
    };
  }
  return {
    ok: true,
    game: withUndo(
      game,
      afterImpostorOut(
        {
          ...base,
          eliminated: [...game.eliminated, playerId],
          notice: { via: 'guess', playerId, wasImpostor: true },
        },
        random,
      ),
    ),
  };
}

/** IMP-06.5: todos os jogadores do lado vencedor, inclusive os eliminados. */
export function winnersOf(game: ImpostorGame): PlayerId[] {
  if (!game.result) return [];
  const impostorsWon = game.result.winner === 'impostors';
  return game.participants.filter((id) => isImpostor(game, id) === impostorsWon);
}

/** Texto do motivo da vitória (IMP-06.3). */
export function winReasonText(result: ImpostorResult, nameOf: (id: PlayerId) => string): string {
  switch (result.reason) {
    case 'allImpostorsEliminated':
      return 'Os inocentes eliminaram todos os impostores';
    case 'impostorsOutnumber':
      return 'Os impostores ficaram em número igual ou maior que os inocentes';
    case 'wordGuessed':
      return `${result.guesserId != null ? nameOf(result.guesserId) : 'O impostor'} (impostor) acertou a palavra`;
    case 'impostorEscaped':
      return 'O impostor escapou da votação';
    case 'groupEnded':
      return 'O grupo encerrou sem pegar o impostor';
  }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Duração do timer como "m:ss" (IMP-01.6), a mesma do timer genérico (RF-04). */
export { formatSeconds } from './timer';

/** IMP-05.2: começa a votação fechada (passa e repassa). */
export function startClosedVote(game: ImpostorGame): ImpostorGame {
  if (game.phase !== 'round' || game.pendingGuess || game.config.voting !== 'closed') return game;
  return { ...game, phase: 'voting', ballots: {} };
}

/** Volta para a rodada antes de alguém votar. */
export function cancelClosedVote(game: ImpostorGame): ImpostorGame {
  if (game.phase !== 'voting' || Object.keys(game.ballots ?? {}).length > 0) return game;
  return { ...game, phase: 'round', ballots: null };
}

/** Quem ainda não votou na votação fechada (IMP-05.2). */
export function pendingVoters(game: ImpostorGame): PlayerId[] {
  if (game.phase !== 'voting') return [];
  const ballots = game.ballots ?? {};
  return aliveOf(game).filter((id) => ballots[id] == null);
}

/**
 * Quem vota agora no celular do host: os que estão no jogo, na ordem da sessão (IMP-05.2).
 * `skip` são os que votam no próprio aparelho (IMP-10.4).
 */
export function nextVoter(game: ImpostorGame, skip: readonly PlayerId[] = []): PlayerId | null {
  return pendingVoters(game).find((id) => !skip.includes(id)) ?? null;
}

/** Em quem o eleitor pode votar: os outros que estão no jogo (ninguém vota em si). */
export function voteOptions(game: ImpostorGame, voterId: PlayerId): PlayerId[] {
  return aliveOf(game).filter((id) => id !== voterId);
}

/**
 * IMP-05.2 e IMP-05.3: o mais votado sai; empate no topo = ninguém sai.
 */
export function tallyBallots(ballots: Record<PlayerId, PlayerId>): PlayerId | null {
  const counts = new Map<PlayerId, number>();
  for (const target of Object.values(ballots)) counts.set(target, (counts.get(target) ?? 0) + 1);
  let best: PlayerId | null = null;
  let max = 0;
  let tie = false;
  for (const [id, n] of counts) {
    if (n > max) {
      best = id;
      max = n;
      tie = false;
    } else if (n === max) tie = true;
  }
  return tie ? null : best;
}

/**
 * Registra o voto secreto do eleitor da vez. Depois do último voto, apura e
 * aplica a eliminação; desfazer volta para a rodada, antes da votação.
 */
export function castBallot(
  game: ImpostorGame,
  targetId: PlayerId,
  random: Random,
  voter: PlayerId | null = nextVoter(game),
): ImpostorGame {
  if (voter == null || !pendingVoters(game).includes(voter)) return game;
  if (!voteOptions(game, voter).includes(targetId)) return game;
  const ballots = { ...game.ballots, [voter]: targetId };
  const voted = { ...game, ballots };
  if (pendingVoters(voted).length > 0) return voted;
  const round: ImpostorGame = { ...game, phase: 'round', ballots: null };
  return applyVote(round, tallyBallots(ballots), random);
}

/** IMP-07.1: pontos que cada jogador ganhou na partida (lado vencedor, inclusive eliminados). */
export function pointsOf(game: ImpostorGame): Map<PlayerId, number> {
  const points = new Map<PlayerId, number>();
  if (!game.result) return points;
  const value =
    game.result.winner === 'impostors'
      ? game.config.points.impostors
      : game.config.points.innocents;
  for (const id of winnersOf(game)) points.set(id, value);
  return points;
}

export type ImpostorStanding = { playerId: PlayerId; name: string; points: number; wins: number };

/**
 * IMP-07.2: pontos acumulados nas partidas de Impostor encerradas da sessão.
 * O mestre não joga, então não pontua (IMP-07.3).
 */
export function impostorStandings(
  games: readonly ImpostorGame[],
  names: Record<PlayerId, string>,
): ImpostorStanding[] {
  const rows = new Map<PlayerId, ImpostorStanding>();
  for (const game of games) {
    if (game.phase !== 'finished') continue;
    for (const [id, points] of pointsOf(game)) {
      const name = names[id] ?? game.names?.[id] ?? 'Jogador removido';
      const row = rows.get(id) ?? { playerId: id, name, points: 0, wins: 0 };
      row.points += points;
      row.wins += 1;
      rows.set(id, row);
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name, 'pt-BR'),
  );
}

/** IMP-03: no modo jogadores a dica é sempre pedida, porque o banco serve a várias partidas. */
export function prepareBankWord(
  text: string,
  hint: string,
  authorId: PlayerId,
): { ok: true; word: SecretWord } | { ok: false; error: WordError } {
  return prepareWord({ ...DEFAULT_IMPOSTOR_CONFIG, impostorGetsHint: true }, text, hint, authorId);
}

/** IMP-08.1: guarda quanto falta no timer da rodada atual. */
export function saveTimer(game: ImpostorGame, leftMs: number): ImpostorGame {
  if (game.phase !== 'round' && game.phase !== 'voting') return game;
  return { ...game, timer: { round: game.round, leftMs: Math.max(0, Math.round(leftMs)) } };
}

/** Tempo salvo para a rodada atual, ou `null` se a rodada começou agora. */
export function savedTimerMs(game: ImpostorGame): number | null {
  return game.timer && game.timer.round === game.round ? game.timer.leftMs : null;
}
