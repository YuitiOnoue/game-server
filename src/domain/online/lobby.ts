/**
 * Lobby da sala online no host (RF-14.4 a RF-14.6): qual aparelho é de qual jogador e o que
 * cada aparelho de convidado vê. TypeScript puro; a conexão fica em `src/utils/sala-host.ts`.
 *
 * A sala na nuvem só conhece aparelhos (id público). Quem liga aparelho a jogador é o host.
 */

import { idPublicoValido } from './protocolo';
import { corDoLobby, lerTelaImpostor, type TelaImpostor } from './impostor';

/** Jogador da sessão, como o host conhece. */
export type JogadorLobby = { id: number; name: string; cor?: number };

export type Lobby = {
  /** Aparelhos conectados agora. */
  conectados: string[];
  /** Aparelho → jogador. Continua ligado se o aparelho cair, para ele voltar como o mesmo (RF-14.9). */
  ligacoes: Record<string, number>;
};

/** O que o aparelho de um convidado mostra (RF-14.14): o lobby e as telas de cada jogo. */
export type TelaConvidado =
  | { tela: 'escolher'; jogadores: JogadorLobby[] }
  | { tela: 'espera'; nome: string; cor?: number }
  | TelaImpostor;

/** O que o convidado pode pedir ao host. */
export type AcaoConvidado = { acao: 'sou'; jogador: number } | { acao: 'nao-sou' };

export const LOBBY_VAZIO: Lobby = { conectados: [], ligacoes: {} };

// RF-14.4 e RF-14.9: a reserva do host também vale quando o app recupera os vínculos.
export function restaurarLobby(
  ligacoes: unknown,
  jogadores: JogadorLobby[],
  hostId: number,
): Lobby {
  const livres = jogadores.filter((j) => j.id !== hostId);
  let lobby = LOBBY_VAZIO;
  if (ligacoes && typeof ligacoes === 'object') {
    for (const [aparelho, jogador] of Object.entries(ligacoes)) {
      if (idPublicoValido(aparelho) && Number.isSafeInteger(jogador)) {
        lobby = aplicarAcao(lobby, aparelho, { acao: 'sou', jogador }, livres);
      }
    }
  }
  return lobby;
}

/** Situação de um jogador no lobby do host (RF-14.6). */
export type SituacaoJogador = 'conectado' | 'caiu' | 'sem-aparelho';

export function entrou(lobby: Lobby, aparelho: string): Lobby {
  if (lobby.conectados.includes(aparelho)) return lobby;
  return { ...lobby, conectados: [...lobby.conectados, aparelho] };
}

export function saiu(lobby: Lobby, aparelho: string): Lobby {
  return { ...lobby, conectados: lobby.conectados.filter((a) => a !== aparelho) };
}

/** Conectados de uma vez (quando o host volta e a sala manda a lista). */
export function comConectados(lobby: Lobby, aparelhos: string[]): Lobby {
  return { ...lobby, conectados: [...new Set(aparelhos)] };
}

/** O host desliga o aparelho (RF-14.4): sai do lobby e solta o jogador. */
export function desligar(lobby: Lobby, aparelho: string): Lobby {
  const ligacoes = { ...lobby.ligacoes };
  delete ligacoes[aparelho];
  return { conectados: lobby.conectados.filter((a) => a !== aparelho), ligacoes };
}

/** Aparelho ligado a um jogador, se houver. */
export function aparelhoDe(lobby: Lobby, jogador: number): string | undefined {
  return Object.keys(lobby.ligacoes).find((a) => lobby.ligacoes[a] === jogador);
}

/** Jogadores que ainda não têm aparelho (os que um convidado pode escolher). */
export function jogadoresLivres(lobby: Lobby, jogadores: JogadorLobby[]): JogadorLobby[] {
  const ligados = new Set(Object.values(lobby.ligacoes));
  return jogadores.filter((j) => !ligados.has(j.id));
}

/**
 * Aplica o pedido de um convidado. "sou" liga o aparelho ao jogador se ele estiver livre;
 * "não sou" solta o jogador para escolher de novo. Pedido inválido não muda nada.
 */
export function aplicarAcao(
  lobby: Lobby,
  aparelho: string,
  acao: AcaoConvidado,
  jogadores: JogadorLobby[],
): Lobby {
  if (acao.acao === 'nao-sou') {
    const ligacoes = { ...lobby.ligacoes };
    delete ligacoes[aparelho];
    return { ...lobby, ligacoes };
  }
  if (lobby.ligacoes[aparelho] !== undefined) return lobby;
  if (!jogadoresLivres(lobby, jogadores).some((j) => j.id === acao.jogador)) return lobby;
  return { ...lobby, ligacoes: { ...lobby.ligacoes, [aparelho]: acao.jogador } };
}

/**
 * Tira do lobby as ligações com jogadores que saíram da sessão. Devolve o lobby e os
 * aparelhos que ficaram sem jogador (precisam escolher de novo).
 */
export function comJogadores(
  lobby: Lobby,
  jogadores: JogadorLobby[],
): { lobby: Lobby; soltos: string[] } {
  const ids = new Set(jogadores.map((j) => j.id));
  const soltos = Object.keys(lobby.ligacoes).filter((a) => !ids.has(lobby.ligacoes[a]));
  if (soltos.length === 0) return { lobby, soltos };
  const ligacoes = { ...lobby.ligacoes };
  for (const a of soltos) delete ligacoes[a];
  return { lobby: { ...lobby, ligacoes }, soltos };
}

/** Tela do lobby para um aparelho: escolher o nome ou esperar com o próprio nome. */
export function telaDoLobby(
  lobby: Lobby,
  aparelho: string,
  jogadores: JogadorLobby[],
): TelaConvidado {
  const jogador = jogadores.find((j) => j.id === lobby.ligacoes[aparelho]);
  if (jogador) return { tela: 'espera', nome: jogador.name, ...corDoLobby(jogador.cor) };
  return { tela: 'escolher', jogadores: jogadoresLivres(lobby, jogadores) };
}

export function situacao(lobby: Lobby, jogador: number): SituacaoJogador {
  const aparelho = aparelhoDe(lobby, jogador);
  if (!aparelho) return 'sem-aparelho';
  return lobby.conectados.includes(aparelho) ? 'conectado' : 'caiu';
}

/** Jogadores com aparelho conectado agora: os que veem segredos e votam no próprio aparelho. */
export function jogadoresConectados(lobby: Lobby): number[] {
  return lobby.conectados.map((a) => lobby.ligacoes[a]).filter((j): j is number => j !== undefined);
}

/** Aparelhos conectados que ainda não escolheram o nome. */
export function escolhendo(lobby: Lobby): number {
  return lobby.conectados.filter((a) => lobby.ligacoes[a] === undefined).length;
}

/** Lê o pedido de um convidado (dados que chegaram pela sala). `null` se não for válido. */
export function lerAcaoConvidado(dados: unknown): AcaoConvidado | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (d.acao === 'sou' && Number.isInteger(d.jogador)) {
    return { acao: 'sou', jogador: d.jogador as number };
  }
  if (d.acao === 'nao-sou') return { acao: 'nao-sou' };
  return null;
}

/** Lê a tela mandada pelo host (no aparelho do convidado). `null` se não for conhecida. */
export function lerTelaConvidado(dados: unknown): TelaConvidado | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (d.tela === 'espera' && typeof d.nome === 'string')
    return { tela: 'espera', nome: d.nome, ...corDoLobby(d.cor) };
  if (typeof d.tela === 'string' && d.tela.startsWith('impostor-')) return lerTelaImpostor(d);
  if (
    d.tela === 'escolher' &&
    Array.isArray(d.jogadores) &&
    d.jogadores.every(
      (j) =>
        typeof j === 'object' &&
        j !== null &&
        Number.isInteger((j as JogadorLobby).id) &&
        typeof (j as JogadorLobby).name === 'string',
    )
  ) {
    return {
      tela: 'escolher',
      jogadores: (d.jogadores as JogadorLobby[]).map((j) => ({
        id: j.id,
        name: j.name,
        ...corDoLobby(j.cor),
      })),
    };
  }
  return null;
}
