import { aoVoltar } from './ao-voltar';
import { registroHost } from './registro-host';
import {
  addOnlineGuest,
  PlayerValidationError,
  renamePlayer,
  sessionByIdQuery,
} from '@/db/sessions-repository';
import { exportSession, hasRunningGame } from '@/db/session-transfer';
import type { AppDatabase } from '@/db/types';
import { enderecoSala } from '@/constants/online';
import {
  LOBBY_VAZIO,
  aparelhoDe,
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
  type RespostaHost,
  type TelaConvidado,
} from '@/domain/online/lobby';
import type { GuidedGame } from '@/domain/game-guides';
import type { Andamento } from '@/domain/online/espera';
import { cabeNaSala, telaTimes, type TelaTimes } from '@/domain/online/ferramentas';
import { comCores, ehTelaImpostor } from '@/domain/online/impostor';
import { pintarPlacar } from '@/domain/online/shared-score';
import { dividir } from '@/domain/online/passar-host';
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
import { normalizeName } from '@/domain/session';
import { SalaTimers } from './sala-timers';

/**
 * Jogo em andamento com suporte ao modo online (RF-14.12): diz a tela de cada jogador e recebe
 * as respostas dos aparelhos. Sem tela do jogo para um jogador, vale a do lobby.
 */
export type JogoOnline = {
  telaDe: (jogador: number) => TelaConvidado | null;
  aoReceber?: (jogador: number, dados: unknown) => void;
  /**
   * Projeções públicas aparecem depois das ações: a ferramenta aberta no host (que pode estar por
   * cima da partida), a partida, a vez de Palavras (RF-08.12), a colocação de um jogo que acabou
   * (QSE-07.1) e o placar acumulado.
   */
  leitura?: 'ferramenta' | 'colocacao' | 'partida' | 'vez' | 'placar';
  /** Cede o aparelho a outro jogo e volta depois dele (RF-07.8). */
  cede?: boolean;
  /** Jogos que ocupam o aparelho a partida toda têm precedência sobre avisos de outros jogos. */
  prioritario?: boolean;
};

/** Estado da conexão do host com a sala. */
export type ConexaoSala = 'conectando' | 'conectada' | 'reconectando';

/** Por que a sala fechou sem o host pedir. */
export type MotivoFechada = 'indisponivel' | 'encerrada' | 'em-outro-lugar';

/** Convite para um convidado ser o host (RF-14.15). */
export type Passagem = { aparelho: string; jogador: number; fase: 'convite' | 'enviando' };

/** Por que o host continuou neste aparelho. */
export type AvisoPassagem = 'recusou' | 'caiu' | 'falhou' | 'partida' | 'grande';

/** O host passou para outro aparelho: a sala continua, e este vira convidado (RF-14.15). */
export type HostPassado = { codigo: string; novoHost: string; nome: string };

export type EstadoSalaHost =
  | { fase: 'fechada'; motivo?: MotivoFechada; sessionId?: number; passado?: HostPassado }
  | { fase: 'abrindo'; sessionId: number }
  | {
      fase: 'aberta';
      sessionId: number;
      codigo: string;
      hostId: number;
      conexao: ConexaoSala;
      lobby: Lobby;
      passagem?: Passagem;
      avisoPassagem?: AvisoPassagem;
    };

/** Nomes novos que os convidados podem criar, por aparelho e na sala toda (RF-14.13). */
const MAX_NOMES_APARELHO = 5;
const MAX_NOMES_SALA = 50;

/** Tempo para o novo host gravar a sessão e assumir a sala (RF-14.15). */
const MS_ASSUMIR = 45_000;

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
      const { sessionId, hostId, codigo, chave, chaveAnterior, ligacoes } = JSON.parse(raw);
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
      this.chaveAnterior = chaveValida(chaveAnterior) ? chaveAnterior : null;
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
          ...(this.chaveAnterior && { chaveAnterior: this.chaveAnterior }),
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
  /** Chave do host anterior, até a sala confirmar a troca pela nova (RF-14.15). */
  private chaveAnterior: string | null = null;
  /** Preenchido quando a chave da sala já foi para o novo host (RF-14.15). */
  private passado: HostPassado | null = null;
  private prazoPassagem: ReturnType<typeof setTimeout> | null = null;
  private db: AppDatabase | null = null;
  private jogadores: JogadorLobby[] = [];
  /** Quantos nomes cada aparelho já criou nesta sala. */
  private nomesCriados = new Map<string, number>();
  private readonly timers = new SalaTimers();
  private pararDeOuvirVolta: (() => void) | null = null;
  /** Jogos ligados à sala, por tela que os ligou (ex.: 'partida', 'palavras'). */
  private jogos = new Map<string, JogoOnline>();
  /** Jogo em andamento para quem espera (RF-14.14). */
  private andamentoDe: ((jogador: number) => Andamento | null) | null = null;
  /** Jogo escolhido na Partida online, ainda sem começar (RF-14.17). */
  private escolhido: GuidedGame | null = null;
  /** Times do último sorteio da sessão (RF-02.11). */
  private sorteio: TelaTimes['times'] | null = null;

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
    this.nomesCriados.clear();
    this.timers.reiniciar();
    this.definir({ fase: 'aberta', sessionId, hostId, codigo, conexao: 'conectando', lobby });
    this.guardar();
    this.pararDeOuvirVolta ??= aoVoltar(() => this.reconectarAgora());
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
    if (this.estado.passagem?.aparelho === aparelho) this.cancelarPassagem();
    this.mandar({ t: 'desligar', aparelho });
    this.mudarLobby(desligar(this.estado.lobby, aparelho));
  }

  /** RF-14.15: chama um convidado conectado para ser o host. Só entre partidas. */
  convidarParaHost(aparelho: string): void {
    if (this.estado.fase !== 'aberta' || this.estado.conexao !== 'conectada' || !this.db) return;
    const { lobby, sessionId } = this.estado;
    const jogador = lobby.ligacoes[aparelho];
    if (this.estado.passagem || jogador === undefined || !lobby.conectados.includes(aparelho)) {
      return;
    }
    if (hasRunningGame(this.db, sessionId)) return this.cancelarPassagem('partida');
    this.definir({
      ...this.estado,
      passagem: { aparelho, jogador, fase: 'convite' },
      avisoPassagem: undefined,
    });
    this.mandarTelas(lobby);
  }

  /** Desiste de passar o host; este aparelho continua com a sala. */
  cancelarPassagem(aviso?: AvisoPassagem): void {
    if (this.prazoPassagem) clearTimeout(this.prazoPassagem);
    this.prazoPassagem = null;
    if (this.estado.fase !== 'aberta') return;
    // Quem aceitou e falhou não pode assumir a sala depois.
    if (this.estado.passagem?.fase === 'enviando') this.mandar({ t: 'cancelar-convite' });
    this.definir({ ...this.estado, passagem: undefined, avisoPassagem: aviso });
    this.mandarTelas(this.estado.lobby);
  }

  private responderPassagem(aparelho: string, resposta: RespostaHost): void {
    if (this.estado.fase !== 'aberta' || this.estado.passagem?.aparelho !== aparelho) return;
    if (resposta === 'recusar') this.cancelarPassagem('recusou');
    else if (resposta === 'falhou') {
      this.passado = null;
      this.cancelarPassagem('falhou');
    } else if (this.estado.passagem.fase === 'convite') this.pedirChaveProvisoria();
  }

  /** O novo host assume com uma chave provisória: a deste aparelho nunca sai daqui. */
  private pedirChaveProvisoria(): void {
    if (this.estado.fase !== 'aberta' || !this.estado.passagem || !this.db) return;
    if (hasRunningGame(this.db, this.estado.sessionId)) return this.cancelarPassagem('partida');
    this.definir({ ...this.estado, passagem: { ...this.estado.passagem, fase: 'enviando' } });
    this.prazoPassagem = setTimeout(() => this.cancelarPassagem('falhou'), MS_ASSUMIR);
    this.mandar({ t: 'convite-host' });
  }

  /**
   * Manda a sessão e a chave provisória da sala. Este aparelho continua sendo o host até o outro
   * assumir: se algo falhar no caminho, a sala e a sessão seguem aqui.
   */
  private enviarSessao(chave: string): void {
    if (this.estado.fase !== 'aberta' || !this.db) return;
    const { sessionId, codigo, hostId, lobby, passagem } = this.estado;
    if (passagem?.fase !== 'enviando') return;
    const { aparelho } = passagem;
    if (hasRunningGame(this.db, sessionId)) return this.cancelarPassagem('partida');
    const ligacoes = { ...lobby.ligacoes };
    delete ligacoes[aparelho];
    let partes: ReturnType<typeof dividir>;
    try {
      const sessao = exportSession(this.db, sessionId);
      partes = dividir({ chave, hostId: passagem.jogador, ligacoes, sessao });
    } catch {
      return this.cancelarPassagem('falhou');
    }
    if (!partes) return this.cancelarPassagem('grande');
    const nomeDe = (id: number) => this.jogadores.find((j) => j.id === id)?.name ?? '';
    this.passado = { codigo, novoHost: nomeDe(passagem.jogador), nome: nomeDe(hostId) };
    for (const parteSessao of partes) this.mandar({ t: 'para', aparelho, dados: { parteSessao } });
  }

  /** Este aparelho recebeu a sessão e passa a ser o host da sala (RF-14.15). */
  assumir(
    db: AppDatabase,
    sala: {
      sessionId: number;
      hostId: number;
      codigo: string;
      chaveAnterior: string;
      chave: string;
      ligacoes: Record<string, number>;
    },
    jogadores: JogadorLobby[],
  ): void {
    if (this.estado.fase !== 'fechada') return;
    this.chave = sala.chave;
    this.chaveAnterior = sala.chaveAnterior;
    const lobby = restaurarLobby(sala.ligacoes, jogadores, sala.hostId);
    this.iniciar(db, sala.sessionId, sala.hostId, sala.codigo, jogadores, lobby);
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
    const convidado = this.estado.passagem?.jogador;
    if (convidado !== undefined && !jogadores.some((j) => j.id === convidado)) {
      this.cancelarPassagem();
    }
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

  /** RF-14.14: o que quem está na espera lê. Chamado a cada mudança das partidas da sessão. */
  definirAndamento(sessionId: number, andamentoDe: (jogador: number) => Andamento | null): void {
    if (this.estado.fase !== 'aberta' || this.estado.sessionId !== sessionId) return;
    this.andamentoDe = andamentoDe;
    this.mandarTelas(this.estado.lobby);
  }

  /** RF-14.17: mostra a quem espera o jogo escolhido na Partida online. `null` volta à espera comum. */
  definirEscolhido(sessionId: number, jogo: GuidedGame | null): void {
    if (this.estado.fase !== 'aberta' || this.estado.sessionId !== sessionId) return;
    if (jogo === this.escolhido) return;
    this.escolhido = jogo;
    this.mandarTelas(this.estado.lobby);
  }

  /** RF-02.11: times do último sorteio, para quem espera. `null` sem sorteio. */
  definirSorteio(sessionId: number, times: TelaTimes['times'] | null): void {
    if (this.estado.fase !== 'aberta' || this.estado.sessionId !== sessionId) return;
    if (times === this.sorteio) return;
    this.sorteio = times;
    this.mandarTelas(this.estado.lobby);
  }

  /**
   * Jogada do host que disputa a ordem com as dos convidados (RF-19.3): vai até a sala e volta,
   * e o jogo a recebe em `aoReceber`, com o jogador do host.
   */
  enviarComoHost(dados: unknown): void {
    this.mandar({ t: 'eco', dados });
  }

  /** Resposta privada a um pedido do aparelho ligado ao jogador (RF-14.8). */
  responderJogador(sessionId: number, jogador: number, dados: unknown): void {
    if (this.estado.fase !== 'aberta' || this.estado.sessionId !== sessionId) return;
    const { lobby } = this.estado;
    const aparelho = aparelhoDe(lobby, jogador);
    if (aparelho && lobby.conectados.includes(aparelho))
      this.mandar({ t: 'para', aparelho, dados });
  }

  /** O host voltou para o app: conecta na hora ou confere se a conexão funciona (RF-14.9). */
  reconectarAgora(): void {
    if (this.estado.fase !== 'aberta') return;
    const ws = this.ws;
    if (ws) return this.timers.conferir(ws, PING, () => this.trocarConexao(ws));
    this.timers.cancelarReconexao();
    this.conectar();
  }

  /** A conexão parecia aberta, mas a sala não respondeu. */
  private trocarConexao(ws: WebSocket): void {
    if (ws !== this.ws || this.estado.fase !== 'aberta') return;
    this.ws = null;
    this.timers.desconectou();
    ws.close();
    this.definir({ ...this.estado, conexao: 'reconectando' });
    this.conectar();
  }

  private conectar(): void {
    if (this.estado.fase !== 'aberta' || this.ws) return;
    const url = `${enderecoSala().replace(/^http/, 'ws')}/api/sala/${this.estado.codigo}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      if (ws !== this.ws) return;
      const chaves = this.chaveAnterior
        ? { chave: this.chaveAnterior, nova: this.chave }
        : { chave: this.chave };
      ws.send(JSON.stringify({ t: 'ola-host', v: VERSAO_PROTOCOLO, ...chaves }));
    };
    ws.onmessage = (evento) => {
      if (ws !== this.ws) return;
      this.timers.respondeu();
      if (evento.data === PONG) return;
      const mensagem = lerMensagemDaSala(String(evento.data));
      if (mensagem) this.receber(mensagem);
    };
    ws.onclose = (evento) => {
      if (ws !== this.ws) return;
      this.ws = null;
      this.timers.desconectou();
      if (this.estado.fase !== 'aberta') return;
      const sessionId = this.estado.sessionId;
      const trocou =
        evento.code === FECHAMENTO.substituida || evento.code === FECHAMENTO.chaveInvalida;
      if (trocou && this.passado) {
        this.encerrar({ fase: 'fechada', sessionId, passado: this.passado });
      } else if (evento.code === FECHAMENTO.substituida) {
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
        if (this.chaveAnterior) {
          this.chaveAnterior = null;
          this.guardar();
        }
        // A conexão caiu no meio do envio: partes podem ter se perdido.
        if (this.estado.passagem?.fase === 'enviando') this.cancelarPassagem('falhou');
        this.definir({ ...this.estado, conexao: 'conectada' });
        this.mudarLobby(comConectados(lobby, mensagem.aparelhos), true);
        return;
      case 'entrou':
        // Quem estava recebendo a sessão recarregou a página ou caiu.
        if (this.enviandoPara(mensagem.aparelho)) {
          this.passado = null;
          this.cancelarPassagem('falhou');
        }
        this.mudarLobby(entrou(lobby, mensagem.aparelho), true);
        return;
      case 'saiu':
        // Enviando, a queda é esperada: o convidado troca de papel ao assumir.
        if (
          this.estado.passagem?.aparelho === mensagem.aparelho &&
          this.estado.passagem.fase === 'convite'
        ) {
          this.cancelarPassagem('caiu');
        }
        this.mudarLobby(saiu(lobby, mensagem.aparelho));
        return;
      case 'convite-host':
        return this.enviarSessao(mensagem.chave);
      case 'eco':
        this.entregar(this.estado.hostId, mensagem.dados);
        return;
      case 'de': {
        const acao = lerAcaoConvidado(mensagem.dados);
        if (acao) {
          const aparelho = mensagem.aparelho;
          if (acao.acao === 'nao-sou') {
            if (this.estado.passagem?.aparelho === aparelho) this.cancelarPassagem('caiu');
            this.mudarLobby(soltar(lobby, aparelho));
            return;
          }
          if (acao.acao === 'host') return this.responderPassagem(aparelho, acao.resposta);
          if (acao.acao === 'renomear') return this.renomear(aparelho, acao.nome);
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
            this.conferirNomesCriados(aparelho);
            novo = addOnlineGuest(this.db, this.estado.sessionId, acao.nome);
          } catch (e) {
            this.mandar({
              t: 'para',
              aparelho,
              dados: telaDoLobby(lobby, aparelho, this.convidados(), erroDoNome(e)),
            });
            return;
          }
          this.nomesCriados.set(aparelho, (this.nomesCriados.get(aparelho) ?? 0) + 1);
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

  /** RF-14.13: um aparelho em laço não enche a sessão de jogadores. */
  private conferirNomesCriados(aparelho: string): void {
    const daSala = [...this.nomesCriados.values()].reduce((soma, n) => soma + n, 0);
    if ((this.nomesCriados.get(aparelho) ?? 0) < MAX_NOMES_APARELHO && daSala < MAX_NOMES_SALA) {
      return;
    }
    throw new PlayerValidationError(
      'Muitos nomes novos nesta sala. Escolha um da lista ou peça ao host para cadastrar.',
    );
  }

  /**
   * RF-14.4: o convidado corrige o próprio nome. Só entre as partidas, porque alguns jogos
   * guardam os nomes do começo.
   */
  private renomear(aparelho: string, nome: string): void {
    if (this.estado.fase !== 'aberta' || !this.db) return;
    const { lobby, sessionId } = this.estado;
    const jogador = lobby.ligacoes[aparelho];
    if (jogador === undefined || !lobby.conectados.includes(aparelho)) return;
    const tela = this.telaDe(lobby, aparelho);
    if (tela.tela !== 'espera' && tela.tela !== 'impostor-placar') return;
    try {
      renamePlayer(this.db, sessionId, jogador, nome);
    } catch (e) {
      this.mandar({ t: 'para', aparelho, dados: { ...tela, erro: erroDoNome(e) } });
      return;
    }
    this.jogadores = this.jogadores.map((j) =>
      j.id === jogador ? { ...j, name: normalizeName(nome) } : j,
    );
    this.mandarTelas(lobby);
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

  private enviandoPara(aparelho: string): boolean {
    if (this.estado.fase !== 'aberta') return false;
    const { passagem } = this.estado;
    return passagem?.aparelho === aparelho && passagem.fase === 'enviando';
  }

  private convidados() {
    const sala = this.estado;
    return sala.fase === 'aberta' ? this.jogadores.filter((j) => j.id !== sala.hostId) : [];
  }

  private mandarTelas(lobby: Lobby): void {
    for (const aparelho of lobby.conectados) {
      this.mandar({ t: 'para', aparelho, dados: this.telaDe(lobby, aparelho) });
    }
  }

  /** O que o aparelho mostra agora, com as cores dos jogadores e o dono do aparelho (RF-14.14). */
  private telaDe(lobby: Lobby, aparelho: string): TelaConvidado {
    const jogador = lobby.ligacoes[aparelho];
    const tela =
      this.telaPassarHost(aparelho) ||
      (jogador !== undefined && this.telaDoJogo(jogador)) ||
      telaDoLobby(lobby, aparelho, this.convidados());
    const corDoJogador = (id: number | undefined) => this.jogadores.find((j) => j.id === id)?.cor;
    const pintada = this.comAndamento(
      tela.tela === 'partida-compartilhada' || tela.tela === 'impostor-placar'
        ? pintarPlacar(tela, corDoJogador)
        : ehTelaImpostor(tela)
          ? comCores(tela, corDoJogador)
          : tela,
      jogador,
    );
    const dono = this.jogadores.find((j) => j.id === jogador);
    if (!dono) return pintada;
    return { nome: dono.name, ...pintada, cor: dono.cor } as TelaConvidado;
  }

  private comAndamento(tela: TelaConvidado, jogador: number | undefined): TelaConvidado {
    if (tela.tela !== 'espera' && tela.tela !== 'impostor-placar') return tela;
    const andamento = jogador === undefined ? null : this.andamentoDe?.(jogador);
    // Uma partida em andamento vale mais que a escolha da próxima.
    if (andamento) return { ...tela, andamento };
    const espera = this.escolhido ? { ...tela, jogo: this.escolhido } : tela;
    if (jogador === undefined || !this.sorteio) return espera;
    const comSorteio = {
      ...espera,
      sorteio: telaTimes(this.sorteio, null, jogador, this.jogadores),
    };
    return cabeNaSala(comSorteio) ? comSorteio : espera;
  }

  private telaPassarHost(aparelho: string): TelaConvidado | null {
    if (this.estado.fase !== 'aberta' || this.estado.passagem?.aparelho !== aparelho) return null;
    const { jogador } = this.estado.passagem;
    const nome = this.jogadores.find((j) => j.id === jogador)?.name;
    return nome === undefined ? null : { tela: 'passar-host', nome };
  }

  private telaDoJogo(jogador: number): TelaConvidado | null {
    let primeiraTela: TelaConvidado | null = null;
    let cedida: TelaConvidado | null = null;
    let ferramenta: TelaConvidado | null = null;
    let colocacao: TelaConvidado | null = null;
    let partida: TelaConvidado | null = null;
    let vez: TelaConvidado | null = null;
    let placar: TelaConvidado | null = null;
    for (const jogo of this.jogos.values()) {
      const tela = jogo.telaDe(jogador);
      if (!tela) continue;
      if (jogo.prioritario) return tela;
      // A última que abriu é a que está na frente no host.
      if (jogo.leitura === 'ferramenta') ferramenta = tela;
      else if (jogo.leitura === 'colocacao') colocacao ??= tela;
      else if (jogo.leitura === 'partida') partida ??= tela;
      else if (jogo.leitura === 'vez') vez ??= tela;
      else if (jogo.leitura === 'placar') placar ??= tela;
      else if (jogo.cede) cedida ??= tela;
      else primeiraTela ??= tela;
    }
    return primeiraTela ?? cedida ?? ferramenta ?? partida ?? vez ?? colocacao ?? placar;
  }

  private mandar(mensagem: MensagemParaSala): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(mensagem));
  }

  private encerrar(estado: EstadoSalaHost): void {
    const ws = this.ws;
    this.ws = null;
    this.timers.desconectou();
    this.pararDeOuvirVolta?.();
    this.pararDeOuvirVolta = null;
    try {
      registroHost.removeItemSync(SalaHost.registro);
    } catch {
      // O navegador pode bloquear o armazenamento.
    }
    this.chave = '';
    this.chaveAnterior = null;
    this.passado = null;
    if (this.prazoPassagem) clearTimeout(this.prazoPassagem);
    this.prazoPassagem = null;
    this.jogos.clear();
    this.andamentoDe = null;
    this.escolhido = null;
    this.sorteio = null;
    this.db = null;
    ws?.close();
    this.definir(estado);
  }
}

function erroDoNome(e: unknown): string {
  if (!(e instanceof PlayerValidationError)) {
    return 'Não foi possível salvar o jogador. Tente de novo.';
  }
  return e.code === 'duplicate' ? 'Já tem um jogador com esse nome.' : e.message;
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
