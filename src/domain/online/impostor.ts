/**
 * Impostor no modo online (IMP-10, docs/requisitos/jogos/impostor.md): o que o aparelho de cada
 * jogador conectado mostra e o que ele pode responder. O jogo continua no host, com as mesmas
 * regras de `src/domain/impostor.ts`; aqui só se decide a tela de cada um (RF-14.8).
 */
import {
  aliveOf,
  canRiskGuess,
  castBallot,
  confirmReveal,
  pendingReveals,
  pendingVoters,
  revealFor,
  voteOptions,
  MAX_HINT_LENGTH,
  MAX_WORD_LENGTH,
  guesserOf,
  hasManyRounds,
  isSecretPlace,
  riskGuess,
  submitGuess,
  savedTimerMs,
  winnersOf,
  winReasonText,
  type ImpostorGame,
} from '../impostor';
import type { Random } from '../random';
import type { PlayerId } from '../teams';
import type { CountdownState } from '../timer';
import type { JogadorLobby } from './lobby';
import { bytesUtf8 } from './protocolo';

export function corDoLobby(value: unknown): { cor?: number } {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? { cor: value }
    : {};
}

/** IMP-10.6: timer só de leitura. O aparelho conta sozinho a partir do que falta. */
export type TimerOnline = { restanteMs: number; rodando: boolean };

/** IMP-01.12: palavras possíveis, iguais para todos. */
export type PalavrasPossiveis = { categoria: string; palavras: string[] };

/** Telas do Impostor no aparelho do convidado. */
export type TelaImpostor =
  /** IMP-10.1: segurar para ver a palavra, ou "Você é o impostor" e a dica. */
  (
    | {
        tela: 'impostor-revelar';
        nome: string;
        papel: 'inocente' | 'impostor';
        palavra: string | null;
        dica: string | null;
      }
    /** IMP-10.4: votação fechada no próprio aparelho. */
    | { tela: 'impostor-votar'; nome: string; opcoes: JogadorLobby[] }
    /** IMP-10.4: já votou, esperando os outros. */
    | { tela: 'impostor-votou'; nome: string }
    /**
     * IMP-10.2, IMP-10.3: escrever a palavra e a dica no próprio aparelho. `erro` vem do host
     * quando a palavra não serve; `tentativa` muda a cada recusa, para o aparelho saber que é
     * uma resposta nova.
     */
    | {
        tela: 'impostor-escrever';
        nome: string;
        quem: 'mestre' | 'jogador';
        dicaObrigatoria: boolean;
        erro: string | null;
        tentativa: number;
      }
    /** IMP-10.2: palavra guardada, esperando os outros. */
    | { tela: 'impostor-escreveu'; nome: string }
    /** IMP-10.6: rodada de dicas. */
    | {
        tela: 'impostor-rodada';
        nome: string;
        /** Número da rodada; `null` na rodada única. */
        rodada: number | null;
        comeca: JogadorLobby | null;
        sairam: JogadorLobby[];
        /** O dono do aparelho já saiu do jogo. */
        saiu: boolean;
        /** Os outros estão na votação fechada. */
        votacao: boolean;
        /** Votação aberta: o grupo decide em voz alta. Um aparelho com a página anterior a ignora. */
        votacaoAberta?: true;
        timer: TimerOnline | null;
        palavras: PalavrasPossiveis | null;
        /** IMP-10.8: só no aparelho do impostor, que pode arriscar a palavra. */
        podeArriscar: boolean;
      }
    /** IMP-10.8: o impostor digita o palpite ou, com a lista (IMP-01.12), escolhe nela. */
    | {
        tela: 'impostor-palpite';
        nome: string;
        /** Já saiu na votação (IMP-05.4); senão, arriscou durante a rodada. */
        eliminado: boolean;
        opcoes: string[] | null;
        /** O palpite não bateu, e o grupo está decidindo no host. */
        enviado: boolean;
      }
    /** IMP-10.8: outro jogador arriscou a palavra durante a rodada. */
    | { tela: 'impostor-adivinhando'; nome: string; quem: JogadorLobby }
    /** IMP-10.7: quem saiu, ou ninguém. */
    | {
        tela: 'impostor-eliminacao';
        nome: string;
        eliminado: JogadorLobby | null;
        eraImpostor: boolean;
        /** Saiu por errar o palpite durante a rodada (IMP-04.5). */
        errouPalpite: boolean;
        /** O dono do aparelho é quem saiu agora. */
        voce: boolean;
        /** O impostor eliminado ainda vai tentar adivinhar (IMP-05.4). */
        vaiAdivinhar: boolean;
      }
    /** IMP-10.7: fim do jogo. */
    | {
        tela: 'impostor-resultado';
        nome: string;
        vencedor: 'inocentes' | 'impostores';
        motivo: string;
        palavra: string;
        impostores: JogadorLobby[];
        /** `null` para o mestre, que não joga. */
        venceu: boolean | null;
      }
  ) & {
    cor?: number;
    /** Partida e rodada desta tela. Volta com a jogada, para uma atrasada não valer em outra. */
    momento?: string;
    /** LOC-09: para o "Como se joga" (RF-14.17). Ausente no Impostor e em host com app anterior. */
    localSecreto?: true;
  };

/** Palavra e dica mandadas pelo aparelho (IMP-10.2, IMP-10.3). O host ainda valida. */
export type PalavraOnline = { palavra: string; dica: string };

/** Lê a palavra mandada pelo aparelho; texto acima do limite é recusado. */
export function lerPalavraOnline(dados: unknown): PalavraOnline | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (d.acao !== 'impostor-palavra' || !ehTexto(d.palavra) || !ehTexto(d.dica)) return null;
  if (d.palavra.length > MAX_WORD_LENGTH || d.dica.length > MAX_HINT_LENGTH) return null;
  return { palavra: d.palavra, dica: d.dica };
}

export type AcaoImpostor =
  | { acao: 'impostor-vi' }
  | { acao: 'impostor-voto'; jogador: PlayerId }
  /** IMP-10.8: o impostor se revela durante a rodada para tentar a palavra. */
  | { acao: 'impostor-arriscar' }
  /** IMP-10.8: `null` = não vai tentar. */
  | { acao: 'impostor-palpite'; palavra: string | null };

/**
 * A mensagem do host tem limite (RF-14.13). Uma lista de palavras maior que isto não vai para o
 * aparelho; ela continua no celular do host.
 */
const MAX_BYTES_PALAVRAS = 10 * 1024;

function palavrasPossiveis(game: ImpostorGame): PalavrasPossiveis | null {
  if (!game.wordList) return null;
  const lista = { categoria: game.wordList.category, palavras: game.wordList.words };
  return bytesUtf8(JSON.stringify(lista)) <= MAX_BYTES_PALAVRAS ? lista : null;
}

/**
 * IMP-10.6: timer da rodada para os aparelhos. `estado` é o que está na tela do host; sem ele
 * (tela fechada), vale o tempo salvo, parado (IMP-08.1).
 */
export function timerDaRodada(
  game: ImpostorGame,
  estado: CountdownState | null,
  agora: number,
): TimerOnline | null {
  if (!game.config.timer.enabled) return null;
  if (estado && 'endsAt' in estado) {
    return { restanteMs: Math.max(0, estado.endsAt - agora), rodando: true };
  }
  const restanteMs = estado?.leftMs ?? savedTimerMs(game) ?? game.config.timer.seconds * 1000;
  return { restanteMs, rodando: false };
}

/**
 * Tela do Impostor para o aparelho de um jogador, ou `null` quando não há nada do jogo para ele
 * agora (o aparelho mostra a espera, IMP-10.5). Quem entrou na sessão depois da distribuição não
 * está na partida e fica na espera (RF-14.4).
 */
export function telaImpostor(
  game: ImpostorGame,
  jogador: PlayerId,
  nomeDe: (id: PlayerId) => string,
  timer: TimerOnline | null = null,
  /** O host está na tela da votação aberta, que não fica salva na partida. */
  votandoEmVozAlta = false,
): TelaImpostor | null {
  const tela = telaDaFase(game, jogador, nomeDe, timer, votandoEmVozAlta);
  return tela && isSecretPlace(game.config) ? { ...tela, localSecreto: true } : tela;
}

function telaDaFase(
  game: ImpostorGame,
  jogador: PlayerId,
  nomeDe: (id: PlayerId) => string,
  timer: TimerOnline | null,
  votandoEmVozAlta: boolean,
): TelaImpostor | null {
  const nome = nomeDe(jogador);
  if (pendingReveals(game).includes(jogador)) {
    const reveal = revealFor(game, jogador);
    return reveal.role === 'innocent'
      ? { tela: 'impostor-revelar', nome, papel: 'inocente', palavra: reveal.word, dica: null }
      : { tela: 'impostor-revelar', nome, papel: 'impostor', palavra: null, dica: reveal.hint };
  }
  if (game.phase === 'voting' && aliveOf(game).includes(jogador)) {
    if (!pendingVoters(game).includes(jogador)) return { tela: 'impostor-votou', nome };
    return {
      tela: 'impostor-votar',
      nome,
      opcoes: voteOptions(game, jogador).map((id) => ({ id, name: nomeDe(id) })),
    };
  }
  const mestre = game.config.wordSource === 'master' && game.config.masterId === jogador;
  if (game.phase === 'distribution' || (!mestre && !game.participants.includes(jogador))) {
    return null;
  }
  const pessoa = (id: PlayerId): JogadorLobby => ({ id, name: nomeDe(id) });
  const adivinha = guesserOf(game);
  if (adivinha === jogador) {
    return {
      tela: 'impostor-palpite',
      nome,
      eliminado: game.phase === 'guess',
      opcoes: palavrasPossiveis(game)?.palavras ?? null,
      enviado: !!game.pendingGuess?.text,
    };
  }
  if (adivinha != null && game.phase === 'round') {
    return { tela: 'impostor-adivinhando', nome, quem: pessoa(adivinha) };
  }
  // Como no host, o aviso de quem saiu vem antes da próxima rodada e do resultado.
  if (game.notice || game.phase === 'guess') {
    const eliminado = game.notice ? game.notice.playerId : game.guessingId;
    return {
      tela: 'impostor-eliminacao',
      nome,
      eliminado: eliminado == null ? null : pessoa(eliminado),
      eraImpostor: game.notice?.wasImpostor ?? true,
      errouPalpite: game.notice?.via === 'guess',
      voce: eliminado === jogador,
      vaiAdivinhar: game.phase === 'guess',
    };
  }
  if (game.phase === 'finished') {
    if (!game.result) return null;
    return {
      tela: 'impostor-resultado',
      nome,
      vencedor: game.result.winner === 'impostors' ? 'impostores' : 'inocentes',
      motivo: winReasonText(game.result, nomeDe),
      palavra: game.word.text,
      impostores: game.impostors.map(pessoa),
      venceu: mestre ? null : winnersOf(game).includes(jogador),
    };
  }
  const votacaoAberta = game.phase === 'round' && votandoEmVozAlta;
  const votacao = game.phase === 'voting' || votacaoAberta;
  return {
    tela: 'impostor-rodada',
    nome,
    rodada: hasManyRounds(game.config.length) ? game.round : null,
    comeca: game.starterId == null ? null : pessoa(game.starterId),
    sairam: game.eliminated.map(pessoa),
    saiu: game.eliminated.includes(jogador),
    votacao,
    ...(votacaoAberta ? { votacaoAberta } : {}),
    timer: votacao ? null : timer,
    palavras: palavrasPossiveis(game),
    podeArriscar: canRiskGuess(game, jogador),
  };
}

export function ehTelaImpostor(tela: { tela: string }): tela is TelaImpostor {
  return tela.tela.startsWith('impostor-');
}

/** Põe a cor de cada jogador citado na tela (RF-01.15). */
export function comCores(
  tela: TelaImpostor,
  corDe: (id: PlayerId) => number | undefined,
): TelaImpostor {
  const pintar = (j: JogadorLobby): JogadorLobby => ({ ...j, ...corDoLobby(corDe(j.id)) });
  switch (tela.tela) {
    case 'impostor-votar':
      return { ...tela, opcoes: tela.opcoes.map(pintar) };
    case 'impostor-rodada':
      return {
        ...tela,
        comeca: tela.comeca && pintar(tela.comeca),
        sairam: tela.sairam.map(pintar),
      };
    case 'impostor-adivinhando':
      return { ...tela, quem: pintar(tela.quem) };
    case 'impostor-eliminacao':
      return { ...tela, eliminado: tela.eliminado && pintar(tela.eliminado) };
    case 'impostor-resultado':
      return { ...tela, impostores: tela.impostores.map(pintar) };
    default:
      return tela;
  }
}

/** Aplica a resposta do aparelho do jogador. Resposta fora de hora não muda nada. */
export function aplicarAcaoImpostor(
  game: ImpostorGame,
  jogador: PlayerId,
  acao: AcaoImpostor,
  random: Random,
): ImpostorGame {
  if (acao.acao === 'impostor-vi') return confirmReveal(game, random, jogador);
  if (acao.acao === 'impostor-arriscar') return riskGuess(game, jogador);
  if (acao.acao === 'impostor-palpite') return submitGuess(game, jogador, acao.palavra, random);
  return castBallot(game, acao.jogador, random, jogador);
}

export function lerAcaoImpostor(dados: unknown): AcaoImpostor | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (d.acao === 'impostor-vi') return { acao: 'impostor-vi' };
  if (d.acao === 'impostor-voto' && Number.isInteger(d.jogador)) {
    return { acao: 'impostor-voto', jogador: d.jogador as number };
  }
  if (d.acao === 'impostor-arriscar') return { acao: 'impostor-arriscar' };
  if (d.acao === 'impostor-palpite') {
    if (d.desistir === true) return { acao: 'impostor-palpite', palavra: null };
    if (ehTexto(d.palavra) && d.palavra.trim() && d.palavra.length <= MAX_WORD_LENGTH) {
      return { acao: 'impostor-palpite', palavra: d.palavra };
    }
  }
  return null;
}

const ehTexto = (v: unknown): v is string => typeof v === 'string';
const ehTextoOuNulo = (v: unknown): v is string | null => v === null || typeof v === 'string';

const ehBooleano = (v: unknown): v is boolean => typeof v === 'boolean';

function lerJogador(v: unknown): JogadorLobby | null {
  if (typeof v !== 'object' || v === null) return null;
  const { id, name, cor } = v as Record<string, unknown>;
  if (!Number.isInteger(id) || !ehTexto(name)) return null;
  return { id: id as number, name, ...corDoLobby(cor) };
}

function lerJogadores(v: unknown): JogadorLobby[] | null {
  if (!Array.isArray(v)) return null;
  const lidos = v.map(lerJogador);
  return lidos.every((j) => j !== null) ? lidos : null;
}

export function lerTimer(v: unknown): TimerOnline | null {
  if (typeof v !== 'object' || v === null) return null;
  const { restanteMs, rodando } = v as Record<string, unknown>;
  if (typeof restanteMs !== 'number' || !(restanteMs >= 0) || !ehBooleano(rodando)) return null;
  return { restanteMs, rodando };
}

function lerPalavras(v: unknown): PalavrasPossiveis | null {
  if (typeof v !== 'object' || v === null) return null;
  const { categoria, palavras } = v as Record<string, unknown>;
  if (!ehTexto(categoria) || !Array.isArray(palavras) || !palavras.every(ehTexto)) return null;
  return { categoria, palavras };
}

/** Telas compartilhadas da partida (IMP-10.6, IMP-10.7). */
function lerTelaDaPartida(d: Record<string, unknown>, nome: string): TelaImpostor | null {
  const base = { nome, ...corDoLobby(d.cor) };
  if (d.tela === 'impostor-rodada') {
    const comeca = d.comeca === null ? null : lerJogador(d.comeca);
    const sairam = lerJogadores(d.sairam);
    const timer = lerTimer(d.timer);
    const palavras = lerPalavras(d.palavras);
    if (
      !(d.rodada === null || Number.isInteger(d.rodada)) ||
      (d.comeca !== null && !comeca) ||
      !sairam ||
      !ehBooleano(d.saiu) ||
      !ehBooleano(d.votacao) ||
      (d.timer !== null && !timer) ||
      (d.palavras !== null && !palavras) ||
      !ehBooleano(d.podeArriscar)
    ) {
      return null;
    }
    return {
      tela: d.tela,
      ...base,
      rodada: d.rodada as number | null,
      comeca,
      sairam,
      saiu: d.saiu,
      votacao: d.votacao,
      ...(d.votacaoAberta === true ? { votacaoAberta: true } : {}),
      timer,
      palavras,
      podeArriscar: d.podeArriscar,
    };
  }
  if (d.tela === 'impostor-palpite') {
    const { eliminado, opcoes, enviado } = d;
    if (!ehBooleano(eliminado) || !ehBooleano(enviado)) return null;
    if (opcoes !== null && !(Array.isArray(opcoes) && opcoes.every(ehTexto))) return null;
    return { tela: d.tela, ...base, eliminado, opcoes, enviado };
  }
  if (d.tela === 'impostor-adivinhando') {
    const quem = lerJogador(d.quem);
    return quem && { tela: d.tela, ...base, quem };
  }
  if (d.tela === 'impostor-eliminacao') {
    const eliminado = d.eliminado === null ? null : lerJogador(d.eliminado);
    if (
      (d.eliminado !== null && !eliminado) ||
      !ehBooleano(d.eraImpostor) ||
      !ehBooleano(d.errouPalpite) ||
      !ehBooleano(d.voce) ||
      !ehBooleano(d.vaiAdivinhar)
    ) {
      return null;
    }
    return {
      tela: d.tela,
      ...base,
      eliminado,
      eraImpostor: d.eraImpostor,
      errouPalpite: d.errouPalpite,
      voce: d.voce,
      vaiAdivinhar: d.vaiAdivinhar,
    };
  }
  if (d.tela === 'impostor-resultado') {
    const impostores = lerJogadores(d.impostores);
    if (
      (d.vencedor !== 'inocentes' && d.vencedor !== 'impostores') ||
      !ehTexto(d.motivo) ||
      !ehTexto(d.palavra) ||
      !impostores ||
      !(d.venceu === null || ehBooleano(d.venceu))
    ) {
      return null;
    }
    return {
      tela: d.tela,
      ...base,
      vencedor: d.vencedor,
      motivo: d.motivo,
      palavra: d.palavra,
      impostores,
      venceu: d.venceu,
    };
  }
  return null;
}

/** Lê uma tela do Impostor mandada pelo host (no aparelho do convidado). */
export function lerTelaImpostor(d: Record<string, unknown>): TelaImpostor | null {
  const tela = lerTela(d);
  return (
    tela && {
      ...tela,
      ...(ehTexto(d.momento) && { momento: d.momento }),
      ...(d.localSecreto === true && { localSecreto: true }),
    }
  );
}

function lerTela(d: Record<string, unknown>): TelaImpostor | null {
  if (!ehTexto(d.nome)) return null;
  if (
    d.tela === 'impostor-revelar' &&
    (d.papel === 'inocente' || d.papel === 'impostor') &&
    ehTextoOuNulo(d.palavra) &&
    ehTextoOuNulo(d.dica)
  ) {
    return {
      tela: d.tela,
      nome: d.nome,
      ...corDoLobby(d.cor),
      papel: d.papel,
      palavra: d.palavra,
      dica: d.dica,
    };
  }
  if (d.tela === 'impostor-votou' || d.tela === 'impostor-escreveu') {
    return { tela: d.tela, nome: d.nome, ...corDoLobby(d.cor) };
  }
  if (
    d.tela === 'impostor-escrever' &&
    (d.quem === 'mestre' || d.quem === 'jogador') &&
    typeof d.dicaObrigatoria === 'boolean' &&
    ehTextoOuNulo(d.erro) &&
    Number.isInteger(d.tentativa)
  ) {
    return {
      tela: d.tela,
      nome: d.nome,
      ...corDoLobby(d.cor),
      quem: d.quem,
      dicaObrigatoria: d.dicaObrigatoria,
      erro: d.erro,
      tentativa: d.tentativa as number,
    };
  }
  if (d.tela === 'impostor-votar') {
    const opcoes = lerJogadores(d.opcoes);
    return opcoes && { tela: d.tela, nome: d.nome, ...corDoLobby(d.cor), opcoes };
  }
  return lerTelaDaPartida(d, d.nome);
}
