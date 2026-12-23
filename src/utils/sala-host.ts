import { AppState, type NativeEventSubscription } from 'react-native';

import { registroHost } from './registro-host';
import { addOnlineGuest, PlayerValidationError, sessionByIdQuery } from '@/db/sessions-repository';
import type { AppDatabase } from '@/db/types';
import { enderecoSala } from '@/constants/online';
import {
  LOBBY_VAZIO,
  soltar,
  vincular,
  comConectados,
  comJogadores,
  desligar,
  entrou,
  lerAcaoConvidado,
  restaurarLobby,
  saiu,
  telaDoLobby,
  type JogadorLobby,
  type Lobby,
  type TelaConvidado,
} from '@/domain/online/lobby';
import { comCores, ehTelaImpostor } from '@/domain/online/impostor';
import {
  FECHAMENTO,
  PING,
  PONG,
  VERSAO_PROTOCOLO,
  chaveValida,
  lerMensagemDaSala,
  normalizarCodigo,
  type MensagemDaSala,
  type MensagemParaSala,
} from '@/domain/online/protocolo';
import { SalaTimers } from './sala-timers';

/**
 * Jogo em andamento com suporte ao modo online (RF-14.12): diz a tela de cada jogador e recebe
 * as respostas dos aparelhos. Sem tela do jogo para um jogador, vale a do lobby.
 */
export type JogoOnline = {
  telaDe: (jogador: number) => TelaConvidado | null;
  aoReceber?: (jogador: number, dados: unknown) => void;
  /** Projeções públicas aparecem depois das ações, com a partida aberta antes do placar acumulado. */
  leitura?: 'partida' | 'placar';
  /** Jogos que ocupam o aparelho a partida toda têm precedência sobre avisos de outros jogos. */
  prioritario?: boolean;
};

/** Estado da conexão do host com a sala. */
export type ConexaoSala = 'conectando' | 'conectada' | 'reconectando';

/** Por que a sala fechou sem o host pedir. */
export type MotivoFechada = 'indisponivel' | 'encerrada' | 'em-outro-lugar';

export type EstadoSalaHost =
  | { fase: 'fechada'; motivo?: MotivoFechada; sessionId?: number }
  | { fase: 'abrindo'; sessionId: number }
  | {
      fase: 'aberta';
      sessionId: number;
      codigo: string;
      hostId: number;
      conexao: ConexaoSala;
      lobby: Lobby;
    };

/**
 * Sala online do lado do host (RF-14.2, RF-14.6, RF-14.9, RF-14.10). Uma por vez, ligada a uma
 * sessão. Fica fora das telas para a sala continuar aberta enquanto o host navega pelo app.
 */
export class SalaHost {
  private static readonly registro = 'sala-host-v1';

  // RF-14.9: restaura somente depois de abrir o banco da sessão.
  restaurar(db: AppDatabase, listar: (id: number) => JogadorLobby[]) {
    if (this.estado.fase !== 'fechada') return;
    try {
      const raw = registroHost.getItemSync(SalaHost.registro);
      if (!raw) return;
      const { sessionId, hostId, codigo, chave, ligacoes } = JSON.parse(raw);
      if (
        !Number.isSafeInteger(sessionId) ||
        !Number.isSafeInteger(hostId) ||
        typeof codigo !== 'string' ||
        !codigo ||
        normalizarCodigo(codigo) !== codigo ||
        !chaveValida(chave)
      )
        return;
      if (sessionByIdQuery(db, sessionId).get()?.status !== 'open') {
        registroHost.removeItemSync(SalaHost.registro);
        fecharCriacaoDescartada(codigo, chave);
        return;
      }
      const jogadores = listar(sessionId);
      if (!jogadores.some((j) => j.id === hostId)) return;
      const lobby = restaurarLobby(ligacoes, jogadores, hostId);
      this.chave = chave;
      this.iniciar(db, sessionId, hostId, codigo, jogadores, lobby);
    } catch {
      // Dados locais inválidos ou armazenamento indisponível não impedem o uso offline.
    }
  }

  private guardar() {
    if (this.estado.fase !== 'aberta') return;
    const { sessionId, codigo, hostId, lobby } = this.estado;
    try {
      registroHost.setItemSync(
        SalaHost.registro,
        JSON.stringify({
          sessionId,
          codigo,
          hostId,
          chave: this.chave,
          ligacoes: lobby.ligacoes,
        }),
      );
    } catch {
      // A sala ainda funciona em memória se o navegador bloquear o armazenamento.
    }
  }

  private abertura: symbol | null = null;
  private estado: EstadoSalaHost = { fase: 'fechada' };
  private ouvintes = new Set<() => void>();
  private ws: WebSocket | null = null;
  private chave = '';
  private db: AppDatabase | null = null;
  private jogadores: JogadorLobby[] = [];
  private readonly timers = new SalaTimers();
  private appState: NativeEventSubscription | null = null;
  /** Jogos ligados à sala, por tela que os ligou (ex.: 'partida', 'palavras'). */
  private jogos = new Map<string, JogoOnline>();

  subscribe = (ouvinte: () => void) => {
    this.ouvintes.add(ouvinte);
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  };

  getSnapshot = () => this.estado;

  private definir(estado: EstadoSalaHost) {
    this.estado = estado;
    for (const ouvinte of this.ouvintes) ouvinte();
  }

  /** Abre uma sala nova para a sessão (RF-14.2). */
  async abrir(
    db: AppDatabase,
    sessionId: number,
    jogadores: JogadorLobby[],
    hostId: number,
  ): Promise<boolean> {
    if (this.estado.fase !== 'fechada' || !jogadores.some((j) => j.id === hostId)) return false;
    if (sessionByIdQuery(db, sessionId).get()?.status !== 'open') return false;
    const pedido = Symbol();
    this.abertura = pedido;
    this.definir({ fase: 'abrindo', sessionId });
    let codigo: string;
    let chave: string;
    try {
      const resposta = await fetch(`${enderecoSala()}/api/sala`, { method: 'POST' });
      if (resposta.status !== 201) throw new Error(`HTTP ${resposta.status}`);
      const corpo = (await resposta.json()) as { codigo?: unknown; chaveHost?: unknown };
      const normalizado = typeof corpo.codigo === 'string' ? normalizarCodigo(corpo.codigo) : null;
      if (!normalizado || !chaveValida(corpo.chaveHost)) throw new Error('Resposta inválida');
      codigo = normalizado;
      chave = corpo.chaveHost;
    } catch {
      if (this.abertura === pedido) {
        this.abertura = null;
        this.definir({ fase: 'fechada', motivo: 'indisponivel', sessionId });
      }
      return false;
    }
    if (this.abertura !== pedido) {
      fecharCriacaoDescartada(codigo, chave);
      return false;
    }

    this.abertura = null;
    if (sessionByIdQuery(db, sessionId).get()?.status !== 'open') {
      fecharCriacaoDescartada(codigo, chave);
      this.definir({ fase: 'fechada' });
      return false;
    }

    this.chave = chave;
    this.iniciar(db, sessionId, hostId, codigo, jogadores, LOBBY_VAZIO);
    return true;
  }

  private iniciar(
    db: AppDatabase,
    sessionId: number,
    hostId: number,
    codigo: string,
    jogadores: JogadorLobby[],
    lobby: Lobby,
  ) {
    this.db = db;
    this.jogadores = jogadores;
    this.timers.reiniciar();
    this.definir({ fase: 'aberta', sessionId, hostId, codigo, conexao: 'conectando', lobby });
    this.guardar();
    this.appState ??= AppState.addEventListener('change', (s) => {
      if (s === 'active') this.reconectarAgora();
    });
    this.conectar();
  }

  /** Fecha a sala: os convidados veem "Sala encerrada" (RF-14.10). */
  fechar(): void {
    this.abertura = null;
    this.mandar({ t: 'fechar' });
    this.encerrar({ fase: 'fechada' });
  }

  /** Encerra somente a sala ligada à sessão arquivada (RF-14.10). */
  fecharDaSessao(sessionId: number): void {
    if (this.estado.fase !== 'fechada' && this.estado.sessionId === sessionId) this.fechar();
  }

  /** Solta o aparelho de um jogador e desconecta (RF-14.4). */
  desligar(aparelho: string): void {
    if (this.estado.fase !== 'aberta') return;
    this.mandar({ t: 'desligar', aparelho });
    this.mudarLobby(desligar(this.estado.lobby, aparelho));
  }

  /** Jogadores da sessão mudaram (nome, novo, removido): atualiza o lobby e as telas. */
  definirJogadores(sessionId: number, jogadores: JogadorLobby[]): void {
    if (this.estado.fase !== 'aberta' || this.estado.sessionId !== sessionId) return;
    const { hostId } = this.estado;
    if (!jogadores.some((j) => j.id === hostId)) return this.fechar();
    const mesmo =
      jogadores.length === this.jogadores.length &&
      jogadores.every(
        (j, i) =>
          j.id === this.jogadores[i].id &&
          j.name === this.jogadores[i].name &&
          j.cor === this.jogadores[i].cor,
      );
    if (mesmo) return;
    this.jogadores = jogadores;
    this.mudarLobby(comJogadores(this.estado.lobby, jogadores).lobby, true);
  }

  /**
   * Liga ou desliga o jogo da sessão (ex.: Impostor, IMP-10). Chamado a cada mudança do jogo,
   * para os aparelhos receberem a tela nova. `chave` separa quem liga: a partida em andamento e
   * a tela que pede as palavras (IMP-10.2) não se desligam uma à outra.
   */
  definirJogo(sessionId: number, jogo: JogoOnline | null, chave = 'partida'): void {
    if (this.estado.fase !== 'aberta' || this.estado.sessionId !== sessionId) return;
    if (!jogo && !this.jogos.has(chave)) return;
    if (jogo) this.jogos.set(chave, jogo);
    else this.jogos.delete(chave);
    this.mandarTelas(this.estado.lobby);
  }

  /**
   * Jogada do host que disputa a ordem com as dos convidados (RF-19.3): vai até a sala e volta,
   * e o jogo a recebe em `aoReceber`, com o jogador do host.
   */
  enviarComoHost(dados: unknown): void {
    this.mandar({ t: 'eco', dados });
  }

  /** Volta a conectar na hora (o app voltou ao primeiro plano). */
  reconectarAgora(): void {
    if (this.estado.fase !== 'aberta' || this.estado.conexao !== 'reconectando' || this.ws) return;
    this.timers.cancelarReconexao();
    this.conectar();
  }

  private conectar(): void {
    if (this.estado.fase !== 'aberta' || this.ws) return;
    const url = `${enderecoSala().replace(/^http/, 'ws')}/api/sala/${this.estado.codigo}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      if (ws !== this.ws) return;
      ws.send(JSON.stringify({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave: this.chave }));
    };
    ws.onmessage = (evento) => {
      if (ws !== this.ws || evento.data === PONG) return;
      const mensagem = lerMensagemDaSala(String(evento.data));
      if (mensagem) this.receber(mensagem);
    };
    ws.onclose = (evento) => {
      if (ws !== this.ws) return;
      this.ws = null;
      this.timers.desconectou();
      if (this.estado.fase !== 'aberta') return;
      const sessionId = this.estado.sessionId;
      if (evento.code === FECHAMENTO.substituida) {
        this.encerrar({ fase: 'fechada', motivo: 'em-outro-lugar', sessionId });
      } else if (
        evento.code === FECHAMENTO.encerrada ||
        evento.code === FECHAMENTO.naoExiste ||
        evento.code === FECHAMENTO.chaveInvalida
      ) {
        this.encerrar({ fase: 'fechada', motivo: 'encerrada', sessionId });
      } else {
        // Queda de rede: tenta de novo, cada vez esperando mais (RF-14.9).
        this.definir({ ...this.estado, conexao: 'reconectando' });
        if (!this.ws) this.timers.agendarReconexao(() => this.conectar());
      }
    };
  }

  private receber(mensagem: MensagemDaSala): void {
    if (this.estado.fase !== 'aberta') return;
    const lobby = this.estado.lobby;
    switch (mensagem.t) {
      case 'pronto-host':
        this.timers.confirmouConexao(() => {
          if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(PING);
        });
        this.definir({ ...this.estado, conexao: 'conectada' });
        this.mudarLobby(comConectados(lobby, mensagem.aparelhos), true);
        return;
      case 'entrou':
        this.mudarLobby(entrou(lobby, mensagem.aparelho), true);
        return;
      case 'saiu':
        this.mudarLobby(saiu(lobby, mensagem.aparelho));
        return;
      case 'eco':
        this.entregar(this.estado.hostId, mensagem.dados);
        return;
      case 'de': {
        const acao = lerAcaoConvidado(mensagem.dados);
        if (acao) {
          const aparelho = mensagem.aparelho;
          if (acao.acao === 'nao-sou') {
            this.mudarLobby(soltar(lobby, aparelho));
            return;
          }
          // RF-14.4: um pedido repetido ou enviado após o desligamento não liga nem cria outro jogador.
          if (!lobby.conectados.includes(aparelho) || lobby.ligacoes[aparelho] !== undefined) {
            return;
          }
          if (acao.acao === 'sou') {
            // Jogador já cadastrado: segue nas partidas em andamento. `vincular` só aceita quem
            // está livre e não é o host; pedido inválido reenvia a lista atualizada.
            this.mudarLobby(vincular(lobby, aparelho, acao.jogador, this.convidados()), true);
            return;
          }
          if (!this.db) return;
          let novo: JogadorLobby;
          try {
            novo = addOnlineGuest(this.db, this.estado.sessionId, acao.nome);
          } catch (e) {
            const erro =
              e instanceof PlayerValidationError
                ? e.code === 'duplicate'
                  ? 'Já tem um jogador com esse nome.'
                  : e.message
                : 'Não foi possível salvar o jogador. Tente de novo.';
            this.mandar({
              t: 'para',
              aparelho,
              dados: telaDoLobby(lobby, aparelho, this.convidados(), erro),
            });
            return;
          }
          this.jogadores = [...this.jogadores, novo];
          this.mudarLobby(vincular(lobby, aparelho, novo.id, this.convidados()));
          return;
        }
        // Resposta do jogo (ex.: voto): só de aparelho ligado a um jogador.
        const jogador = lobby.ligacoes[mensagem.aparelho];
        if (jogador === undefined) return;
        this.entregar(jogador, mensagem.dados);
        return;
      }
    }
  }

  private entregar(jogador: number, dados: unknown): void {
    for (const jogo of this.jogos.values()) jogo.aoReceber?.(jogador, dados);
  }

  /** Troca o lobby e manda a tela de cada aparelho conectado (RF-14.8). */
  private mudarLobby(lobby: Lobby, forcarTelas = false): void {
    if (this.estado.fase !== 'aberta') return;
    const mudou = lobby !== this.estado.lobby;
    const salvar = lobby.ligacoes !== this.estado.lobby.ligacoes;
    if (mudou) this.definir({ ...this.estado, lobby });
    if (salvar) this.guardar();
    if (!mudou && !forcarTelas) return;
    this.mandarTelas(lobby);
  }

  private convidados() {
    const sala = this.estado;
    return sala.fase === 'aberta' ? this.jogadores.filter((j) => j.id !== sala.hostId) : [];
  }

  private mandarTelas(lobby: Lobby): void {
    for (const aparelho of lobby.conectados) {
      const jogador = lobby.ligacoes[aparelho];
      const tela =
        (jogador !== undefined && this.telaDoJogo(jogador)) ||
        telaDoLobby(lobby, aparelho, this.convidados());
      const corDoJogador = (id: number | undefined) => this.jogadores.find((j) => j.id === id)?.cor;
      const pintada = ehTelaImpostor(tela) ? comCores(tela, corDoJogador) : tela;
      const dados = 'nome' in pintada ? { ...pintada, cor: corDoJogador(jogador) } : pintada;
      this.mandar({ t: 'para', aparelho, dados });
    }
  }

  private telaDoJogo(jogador: number): TelaConvidado | null {
    let primeiraTela: TelaConvidado | null = null;
    let partida: TelaConvidado | null = null;
    let placar: TelaConvidado | null = null;
    for (const jogo of this.jogos.values()) {
      const tela = jogo.telaDe(jogador);
      if (!tela) continue;
      if (jogo.prioritario) return tela;
      if (jogo.leitura === 'partida') partida ??= tela;
      else if (jogo.leitura === 'placar') placar ??= tela;
      else primeiraTela ??= tela;
    }
    return primeiraTela ?? partida ?? placar;
  }

  private mandar(mensagem: MensagemParaSala): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(mensagem));
  }

  private encerrar(estado: EstadoSalaHost): void {
    const ws = this.ws;
    this.ws = null;
    this.timers.desconectou();
    this.appState?.remove();
    this.appState = null;
    try {
      registroHost.removeItemSync(SalaHost.registro);
    } catch {
      // O navegador pode bloquear o armazenamento.
    }
    this.chave = '';
    this.jogos.clear();
    this.db = null;
    ws?.close();
    this.definir(estado);
  }
}

/** Encerra a criação descartada sem registrar host ou reconectar (RF-14.10). */
function fecharCriacaoDescartada(codigo: string, chave: string): void {
  try {
    const ws = new WebSocket(`${enderecoSala().replace(/^http/, 'ws')}/api/sala/${codigo}`);
    const timeout = setTimeout(() => ws.close(), 5000);
    ws.onclose = () => clearTimeout(timeout);
    ws.onerror = () => ws.close();
    ws.onopen = () => ws.send(JSON.stringify({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave }));
    ws.onmessage = ({ data }) => {
      if (lerMensagemDaSala(String(data))?.t === 'pronto-host') {
        ws.send(JSON.stringify({ t: 'fechar' }));
      }
    };
  } catch {
    // Se a rede cair, o alarme de inatividade do Worker fecha a sala (RF-14.10).
  }
}

export const salaHost = new SalaHost();
