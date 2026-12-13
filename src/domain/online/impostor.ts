/**
 * Impostor no modo online (IMP-10, docs/requisitos/jogos/impostor.md): o que o aparelho de cada
 * jogador conectado mostra e o que ele pode responder. O jogo continua no host, com as mesmas
 * regras de `src/domain/impostor.ts`; aqui só se decide a tela de cada um (RF-14.8).
 */
import {
  aliveOf,
  castBallot,
  confirmReveal,
  pendingReveals,
  pendingVoters,
  revealFor,
  voteOptions,
  MAX_HINT_LENGTH,
  MAX_WORD_LENGTH,
  type ImpostorGame,
} from '../impostor';
import type { Random } from '../random';
import type { PlayerId } from '../teams';
import type { JogadorLobby } from './lobby';

export function corDoLobby(value: unknown): { cor?: number } {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? { cor: value }
    : {};
}

/** Telas do Impostor no aparelho do convidado. */
export type TelaImpostor =
  /** IMP-10.1: deslizar para ver a palavra, ou "Você é o impostor" e a dica. */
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
  ) & { cor?: number };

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

export type AcaoImpostor = { acao: 'impostor-vi' } | { acao: 'impostor-voto'; jogador: PlayerId };

/**
 * Tela do Impostor para o aparelho de um jogador, ou `null` quando não há segredo nem voto para
 * ele agora (o aparelho mostra a espera, IMP-10.5).
 */
export function telaImpostor(
  game: ImpostorGame,
  jogador: PlayerId,
  nomeDe: (id: PlayerId) => string,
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
  return null;
}

/** Aplica a resposta do aparelho do jogador. Resposta fora de hora não muda nada. */
export function aplicarAcaoImpostor(
  game: ImpostorGame,
  jogador: PlayerId,
  acao: AcaoImpostor,
  random: Random,
): ImpostorGame {
  if (acao.acao === 'impostor-vi') return confirmReveal(game, random, jogador);
  return castBallot(game, acao.jogador, random, jogador);
}

export function lerAcaoImpostor(dados: unknown): AcaoImpostor | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (d.acao === 'impostor-vi') return { acao: 'impostor-vi' };
  if (d.acao === 'impostor-voto' && Number.isInteger(d.jogador)) {
    return { acao: 'impostor-voto', jogador: d.jogador as number };
  }
  return null;
}

const ehTexto = (v: unknown): v is string => typeof v === 'string';
const ehTextoOuNulo = (v: unknown): v is string | null => v === null || typeof v === 'string';

/** Lê uma tela do Impostor mandada pelo host (no aparelho do convidado). */
export function lerTelaImpostor(dados: Record<string, unknown>): TelaImpostor | null {
  const d = dados;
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
  if (
    d.tela === 'impostor-votar' &&
    Array.isArray(d.opcoes) &&
    d.opcoes.every(
      (o) =>
        typeof o === 'object' &&
        o !== null &&
        Number.isInteger((o as JogadorLobby).id) &&
        ehTexto((o as JogadorLobby).name),
    )
  ) {
    return {
      tela: d.tela,
      nome: d.nome,
      ...corDoLobby(d.cor),
      opcoes: (d.opcoes as JogadorLobby[]).map((o) => ({
        id: o.id,
        name: o.name,
        ...corDoLobby(o.cor),
      })),
    };
  }
  return null;
}
