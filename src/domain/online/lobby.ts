/**
 * Lobby da sala online no host (RF-14.4 a RF-14.6): qual aparelho é de qual jogador e o que
 * cada aparelho de convidado vê. TypeScript puro; a conexão fica em `src/utils/sala-host.ts`.
 *
 * A sala na nuvem só conhece aparelhos (id público). Quem liga aparelho a jogador é o host.
 */

import type { GuidedGame } from '../game-guides';
import { idPublicoValido } from './protocolo';
import { lerTelaCampainha, type TelaCampainha } from './campainha';
import { lerSorteio, lerTelaFerramenta, type TelaFerramenta, type TelaTimes } from './ferramentas';
import { readSharedScore, type SharedScoreView } from './shared-score';
import { lerAndamento, type Andamento } from './espera';
import { lerJogoEscolhido } from './jogo-da-tela';
import { corDoLobby, lerTelaImpostor, type TelaImpostor } from './impostor';
import { readTop5View, type Top5View } from './meu-top-5';
import {
  readPearlsView,
  readPhraseView,
  type PearlsView,
  type PhraseView,
} from './adivinhe-a-frase';
import {
  lerTelaProibida,
  lerTelaProibidaEscrever,
  type TelaProibida,
  type TelaProibidaEscrever,
} from './palavra-proibida';
import {
  lerTelaPalavras,
  type TelaPalavras,
  type TelaPalavrasEscrever,
  type TelaPalavrasEspera,
} from './palavras';
import { lerTelaQse, type TelaQse } from './quem-sou-eu';
import { lerTelaStop, type TelaStop } from './stop';
import { lerTelaFuncoes, type TelaFuncoes } from './funcoes-secretas';
import { lerTelaOrdemSecreta, type TelaOrdemSecreta } from './ordem-secreta';
import { lerTelaMostLikely, type TelaMostLikely } from './quem-e-mais-provavel';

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
  | {
      tela: 'nome';
      /** Jogadores da sessão sem aparelho, fora o host: o convidado pode escolher um. */
      jogadores: JogadorLobby[];
      erro?: string;
      /** Host com app anterior ao cadastro pelo nome: só dá para escolher da lista. */
      soLista?: boolean;
    }
  | {
      tela: 'espera';
      nome: string;
      cor?: number;
      /** O host aceita `renomear`. Sem a marca (host com app anterior), o botão não aparece. */
      editarNome?: true;
      /** Jogo em andamento enquanto a pessoa espera. Ausente: sem jogo, ou host com app anterior. */
      andamento?: Andamento;
      /** RF-14.17: jogo que o host escolheu na Partida online e ainda não começou. */
      jogo?: GuidedGame;
      /** RF-02.11: último sorteio de times. Ausente sem sorteio, com um jogo ou em host com app anterior. */
      sorteio?: TelaTimes;
      /** Por que o nome novo foi recusado. */
      erro?: string;
    }
  /** RF-14.15: o host chamou este convidado para ser o novo host. */
  | { tela: 'passar-host'; nome: string; cor?: number }
  | TelaCampainha
  | TelaImpostor
  | Top5View
  | SharedScoreView
  | PhraseView
  | PearlsView
  | TelaPalavras
  | TelaPalavrasEspera
  | TelaPalavrasEscrever
  | TelaProibida
  | TelaProibidaEscrever
  | TelaStop
  | TelaQse
  | TelaFuncoes
  | TelaOrdemSecreta
  | TelaMostLikely
  | TelaFerramenta;

/**
 * O que o convidado pode pedir ao host (RF-14.4): ser um jogador livre da sessão, entrar com
 * um nome novo, corrigir o próprio nome ou soltar o próprio jogador (`nao-sou`, usado ao sair
 * da sala).
 */
export type AcaoConvidado =
  | { acao: 'sou'; jogador: number }
  | { acao: 'entrar'; nome: string }
  | { acao: 'renomear'; nome: string }
  | { acao: 'nao-sou' }
  /** RF-14.15: resposta ao convite para ser o host, ou aviso de que não deu para assumir. */
  | { acao: 'host'; resposta: RespostaHost };

export type RespostaHost = 'aceitar' | 'recusar' | 'falhou';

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
        lobby = vincular(lobby, aparelho, jogador, livres);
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

/** Jogadores que ainda não têm aparelho (os que um convidado pode escolher, RF-14.4). */
export function jogadoresLivres(lobby: Lobby, jogadores: JogadorLobby[]): JogadorLobby[] {
  const ligados = new Set(Object.values(lobby.ligacoes));
  return jogadores.filter((j) => !ligados.has(j.id));
}

/**
 * RF-14.4: liga o aparelho a um jogador. Só liga se o aparelho ainda não tem jogador e o
 * jogador está em `jogadores` (lista do host, sem o host) e livre; senão não muda nada.
 */
export function vincular(
  lobby: Lobby,
  aparelho: string,
  jogador: number,
  jogadores: JogadorLobby[],
): Lobby {
  if (lobby.ligacoes[aparelho] !== undefined || aparelhoDe(lobby, jogador)) return lobby;
  if (!jogadores.some((j) => j.id === jogador)) return lobby;
  return { ...lobby, ligacoes: { ...lobby.ligacoes, [aparelho]: jogador } };
}

/**
 * Tira do lobby as ligações com jogadores que saíram da sessão. Devolve o lobby e os
 * aparelhos que ficaram sem jogador (precisam se cadastrar de novo).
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

/** Solta o jogador do aparelho (ação `nao-sou`): o convidado volta a escolher ou digitar. */
export function soltar(lobby: Lobby, aparelho: string): Lobby {
  if (lobby.ligacoes[aparelho] === undefined) return lobby;
  const ligacoes = { ...lobby.ligacoes };
  delete ligacoes[aparelho];
  return { ...lobby, ligacoes };
}

/**
 * Tela do lobby para um aparelho: escolher um nome livre ou digitar um novo, ou esperar com
 * o próprio nome.
 */
export function telaDoLobby(
  lobby: Lobby,
  aparelho: string,
  jogadores: JogadorLobby[],
  erro?: string,
): TelaConvidado {
  const jogador = jogadores.find((j) => j.id === lobby.ligacoes[aparelho]);
  if (jogador) {
    return {
      tela: 'espera',
      nome: jogador.name,
      ...corDoLobby(jogador.cor),
      editarNome: true,
      ...(erro === undefined ? {} : { erro }),
    };
  }
  return {
    tela: 'nome',
    jogadores: jogadoresLivres(lobby, jogadores),
    ...(erro === undefined ? {} : { erro }),
  };
}

export function situacao(lobby: Lobby, jogador: number): SituacaoJogador {
  const aparelho = aparelhoDe(lobby, jogador);
  if (!aparelho) return 'sem-aparelho';
  return lobby.conectados.includes(aparelho) ? 'conectado' : 'caiu';
}

/** RF-14.5: cada um dos jogadores está com o próprio aparelho na mão. O host conta como conectado. */
export function todosConectados(
  lobby: Lobby,
  hostId: number,
  jogadores: readonly number[],
): boolean {
  return (
    jogadores.length > 0 &&
    jogadores.every((id) => id === hostId || situacao(lobby, id) === 'conectado')
  );
}

/**
 * RF-14.16: o que falta para começar uma partida online: a sala aberta, a conexão com ela ou um
 * convidado conectado. `null` quando dá para começar.
 */
export function faltaNaSala(
  sala: { conexao: string; hostId: number; lobby: Lobby } | null,
  jogadores: readonly number[],
): 'sala' | 'conexao' | 'convidado' | null {
  if (!sala) return 'sala';
  if (sala.conexao !== 'conectada') return 'conexao';
  const convidado = jogadores.some(
    (id) => id !== sala.hostId && situacao(sala.lobby, id) === 'conectado',
  );
  return convidado ? null : 'convidado';
}

/** IMP-10: quem caiu ainda pode voltar ou usar o aparelho do host por escolha explícita. */
export function jogadoresVinculados(lobby: Lobby): number[] {
  return Object.values(lobby.ligacoes);
}

/** Aparelhos conectados que ainda não informaram o nome. */
export function escolhendo(lobby: Lobby): number {
  return lobby.conectados.filter((a) => lobby.ligacoes[a] === undefined).length;
}

/** Lê o pedido de um convidado (dados que chegaram pela sala). `null` se não for válido. */
export function lerAcaoConvidado(dados: unknown): AcaoConvidado | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (d.acao === 'entrar' && typeof d.nome === 'string') return { acao: 'entrar', nome: d.nome };
  if (d.acao === 'renomear' && typeof d.nome === 'string') {
    return { acao: 'renomear', nome: d.nome };
  }
  if (d.acao === 'sou' && Number.isSafeInteger(d.jogador)) {
    return { acao: 'sou', jogador: d.jogador as number };
  }
  if (d.acao === 'nao-sou') return { acao: 'nao-sou' };
  if (
    d.acao === 'host' &&
    (d.resposta === 'aceitar' || d.resposta === 'recusar' || d.resposta === 'falhou')
  ) {
    return { acao: 'host', resposta: d.resposta };
  }
  return null;
}

/** Jogador ligado ao aparelho. O host manda o nome e a cor dele junto de qualquer tela. */
export type DonoDaTela = { nome: string; cor?: number };

/**
 * RF-14.14: de quem é o aparelho que recebeu a tela. `null` antes de escolher o nome, ou em telas
 * que um host com app anterior manda sem o nome.
 */
export function lerDono(dados: unknown): DonoDaTela | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const { nome, cor } = dados as Record<string, unknown>;
  return typeof nome === 'string' ? { nome, ...corDoLobby(cor) } : null;
}

/** Lê a tela mandada pelo host (no aparelho do convidado). `null` se não for conhecida. */
export function lerTelaConvidado(dados: unknown): TelaConvidado | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const d = dados as Record<string, unknown>;
  if (d.tela === 'espera' && typeof d.nome === 'string')
    return {
      tela: 'espera',
      nome: d.nome,
      ...corDoLobby(d.cor),
      ...(d.editarNome === true ? { editarNome: true } : {}),
      ...lerAndamento(d.andamento),
      ...lerJogoEscolhido(d.jogo),
      ...lerSorteio(d.sorteio),
      ...(typeof d.erro === 'string' ? { erro: d.erro } : {}),
    };
  if (d.tela === 'passar-host' && typeof d.nome === 'string')
    return { tela: 'passar-host', nome: d.nome, ...corDoLobby(d.cor) };
  if (d.tela === 'partida-compartilhada' || d.tela === 'impostor-placar') return readSharedScore(d);
  if (typeof d.tela === 'string' && d.tela.startsWith('impostor-')) return lerTelaImpostor(d);
  if (d.tela === 'campainha') return lerTelaCampainha(d);
  if (d.tela === 'adivinhe-a-frase') return readPhraseView(d);
  if (d.tela === 'meu-top-5') return readTop5View(d);
  if (d.tela === 'adivinhe-a-frase-perolas') return readPearlsView(d);
  if (d.tela === 'quem-sou-eu') return lerTelaQse(d);
  if (d.tela === 'palavra-proibida') return lerTelaProibida(d);
  if (d.tela === 'palavra-proibida-escrever') return lerTelaProibidaEscrever(d);
  if (d.tela === 'stop') return lerTelaStop(d);
  if (d.tela === 'ordem-secreta') return lerTelaOrdemSecreta(d);
  if (d.tela === 'quem-e-mais-provavel') return lerTelaMostLikely(d);
  if (d.tela === 'funcoes-secretas') return lerTelaFuncoes(d);
  if (typeof d.tela === 'string' && d.tela.startsWith('palavras')) return lerTelaPalavras(d);
  if (d.tela === 'dados' || d.tela === 'roleta' || d.tela === 'times' || d.tela === 'personagens') {
    return lerTelaFerramenta(d);
  }
  if (d.tela === 'nome' || d.tela === 'escolher') {
    const jogadores = lerJogadores(d.jogadores);
    if (!jogadores || (d.erro !== undefined && typeof d.erro !== 'string')) return null;
    // Host com app anterior ao RF-14.4 atual manda "escolher": só dá para escolher da lista.
    if (d.tela === 'escolher') return { tela: 'nome', jogadores, soLista: true };
    return { tela: 'nome', jogadores, ...(d.erro === undefined ? {} : { erro: d.erro }) };
  }
  return null;
}

function lerJogadores(dados: unknown): JogadorLobby[] | null {
  if (dados === undefined) return [];
  if (!Array.isArray(dados)) return null;
  const jogadores: JogadorLobby[] = [];
  for (const j of dados) {
    if (typeof j !== 'object' || j === null) return null;
    const { id, name, cor } = j as Record<string, unknown>;
    if (!Number.isSafeInteger(id) || typeof name !== 'string') return null;
    jogadores.push({ id: id as number, name, ...corDoLobby(cor) });
  }
  return jogadores;
}
