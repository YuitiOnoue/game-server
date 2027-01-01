import { enderecoSala } from '@/constants/online';
import {
  lerDono,
  lerTelaConvidado,
  type AcaoConvidado,
  type DonoDaTela,
  type TelaConvidado,
} from '@/domain/online/lobby';
import {
  aoReceberTela,
  dadosDaJogada,
  lerJogadaGuardada,
  momentoDaTela,
  type JogadaGuardada,
} from '@/domain/online/jogada';
import {
  lerPapelVisto,
  papelDaTela,
  podeRever,
  type PapelVisto,
} from '@/domain/online/papel-visto';
import { lerParte, type ParteSessao } from '@/domain/online/passar-host';
import {
  BYTES_CHAVE,
  FECHAMENTO,
  PING,
  PONG,
  VERSAO_PROTOCOLO,
  chaveDeBytes,
  chaveValida,
  lerMensagemDaSala,
} from '@/domain/online/protocolo';
import { objeto } from '@/domain/online/validacao';
import { readMostLikelyReply, type MostLikelyReply } from '@/domain/online/quem-e-mais-provavel';

import { SalaTimers } from './sala-timers';

/** Por que a conexão do convidado terminou. */
export type FimConvidado =
  'encerrada' | 'nao-existe' | 'desligado' | 'outra-aba' | 'cheia' | 'saiu';

export type EstadoConvidado =
  | { fase: 'conectando' }
  | { fase: 'saindo' }
  /** O host mandou uma tela que esta versão da página não conhece (RF-14.18). */
  | { fase: 'desatualizado' }
  /**
   * `guardada`: a jogada desta tela ainda não chegou ao host (RF-14.9). `dono`: o jogador deste
   * aparelho, `null` enquanto ele não escolheu o nome (RF-14.14).
   */
  | {
      fase: 'sem-conexao' | 'aguardando-host';
      tela: TelaConvidado | null;
      dono: DonoDaTela | null;
      guardada: boolean;
    }
  | { fase: 'tela'; tela: TelaConvidado; dono: DonoDaTela | null; guardada: boolean }
  | { fase: 'fim'; motivo: FimConvidado };

/** Sem tela nova do host nesse tempo, o convidado vê que a jogada ainda não chegou. */
const MS_AVISAR_JOGADA = 3000;
const PREFIXO_JOGADA = 'auxiliar-jogos:jogada:';
/** Um papel por navegador: o de outra sala ou partida é trocado pelo novo. */
const CHAVE_PAPEL = 'auxiliar-jogos:papel';
const CHAVE_APARELHO = 'auxiliar-jogos:aparelho';
let chaveTemporaria: string | undefined;

/**
 * Chave deste navegador (RF-14.9): fica guardada para o convidado que recarrega ou fecha a
 * página voltar como o mesmo jogador. Não identifica a pessoa; só a sala a vê.
 */
export function chaveDoAparelho(): string {
  try {
    const guardada = globalThis.localStorage?.getItem(CHAVE_APARELHO);
    if (chaveValida(guardada)) return guardada;
  } catch {
    // O navegador pode bloquear o armazenamento. A chave continua valendo nesta página.
  }
  const chave = (chaveTemporaria ??= chaveDeBytes(
    crypto.getRandomValues(new Uint8Array(BYTES_CHAVE)),
  ));
  try {
    globalThis.localStorage?.setItem(CHAVE_APARELHO, chave);
  } catch {
    // Sem espaço ou permissão, a sala funciona com a chave em memória.
  }
  return chave;
}

function temTela(dados: unknown): boolean {
  return typeof (dados as { tela?: unknown } | null)?.tela === 'string';
}

const FINS: Partial<Record<number, FimConvidado>> = {
  [FECHAMENTO.encerrada]: 'encerrada',
  [FECHAMENTO.naoExiste]: 'nao-existe',
  [FECHAMENTO.desligado]: 'desligado',
  [FECHAMENTO.substituida]: 'outra-aba',
  [FECHAMENTO.cheia]: 'cheia',
  [FECHAMENTO.saiu]: 'saiu',
};

/**
 * Conexão do aparelho do convidado com a sala (RF-14.3, RF-14.9): recebe a tela que o host
 * manda e envia as escolhas. Cai a rede: tenta de novo sozinha.
 */
export class SalaConvidado {
  private estado: EstadoConvidado = { fase: 'conectando' };
  private ouvintes = new Set<() => void>();
  private ws: WebSocket | null = null;
  private tela: TelaConvidado | null = null;
  private dono: DonoDaTela | null = null;
  private readonly timers = new SalaTimers();
  private ativa = false;
  private pronta = false;
  private jogada: JogadaGuardada | null = null;
  private papel: PapelVisto | null = null;
  private atrasada = false;
  private avisoJogada: ReturnType<typeof setTimeout> | null = null;
  private aoReceberParte: ((parte: ParteSessao) => void) | null = null;
  private readonly respostasMostLikely = new Set<(reply: MostLikelyReply) => void>();

  constructor(
    private readonly codigo: string,
    private readonly chave: string,
  ) {
    try {
      this.jogada = lerJogadaGuardada(sessionStorage.getItem(PREFIXO_JOGADA + codigo));
    } catch {
      // Sem armazenamento, a jogada vale enquanto a página estiver aberta.
    }
    try {
      this.papel = lerPapelVisto(localStorage.getItem(CHAVE_PAPEL));
    } catch {
      // Sem armazenamento, o papel também vale só com a página aberta.
    }
  }

  subscribe = (ouvinte: () => void) => {
    this.ouvintes.add(ouvinte);
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  };

  getSnapshot = () => this.estado;

  ouvirMostLikely = (listener: (reply: MostLikelyReply) => void) => {
    this.respostasMostLikely.add(listener);
    return () => {
      this.respostasMostLikely.delete(listener);
    };
  };

  private definir(estado: EstadoConvidado) {
    this.estado = estado;
    for (const ouvinte of this.ouvintes) ouvinte();
  }

  iniciar(): void {
    if (this.ativa) return;
    this.ativa = true;
    this.timers.reiniciar();
    this.definir({ fase: 'conectando' });
    this.conectar();
  }

  parar(): void {
    this.ativa = false;
    this.pronta = false;
    this.timers.desconectou();
    this.pararAviso();
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  /** RF-14.4: a sala confirma a saída, mesmo que o host esteja desconectado. */
  sair(): void {
    this.largarJogada();
    this.largarPapel();
    this.tela = null;
    this.dono = null;
    this.definir({ fase: 'saindo' });
    this.enviarSaida();
  }

  /** A página voltou a aparecer ou a rede voltou: conecta na hora ou confere a conexão (RF-14.9). */
  reconectarAgora(): void {
    if (!this.ativa) return;
    const ws = this.ws;
    if (ws) return this.timers.conferir(ws, PING, () => this.trocarConexao(ws));
    this.timers.cancelarReconexao();
    this.conectar();
  }

  /** A conexão parecia aberta, mas a sala não respondeu. */
  private trocarConexao(ws: WebSocket): void {
    if (ws !== this.ws) return;
    this.ws = null;
    this.pronta = false;
    this.timers.desconectou();
    ws.close();
    if (this.estado.fase !== 'saindo') this.mostrar('sem-conexao');
    this.conectar();
  }

  enviar(acao: AcaoConvidado | Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ t: 'enviar', dados: acao }));
    }
  }

  /**
   * Jogada de um jogo: fica guardada até a tela do host mostrar que ele a recebeu (RF-14.9). Uma por
   * vez; jogar de novo antes disso troca a guardada.
   */
  jogar(dados: Record<string, unknown>): void {
    if (dados.acao === 'impostor-vi') this.guardarPapel();
    // QMP-02: perguntas e pedidos auxiliares têm resposta própria, fora do voto guardado.
    if (
      dados.acao === 'quem-e-mais-provavel' &&
      (!objeto(dados.action) || dados.action.kind !== 'vote')
    ) {
      return this.enviar(dados);
    }
    const momento = momentoDaTela(this.tela);
    if (momento === null) return this.enviar(dados);
    this.largarJogada();
    this.jogada = { momento, dados, em: Date.now() };
    try {
      sessionStorage.setItem(PREFIXO_JOGADA + this.codigo, JSON.stringify(this.jogada));
    } catch {
      // Continua guardada em memória.
    }
    this.enviarJogada();
    if (this.estado.fase !== 'tela') this.atualizar();
  }

  private enviarJogada(): void {
    if (!this.jogada) return;
    if (this.pronta) this.enviar(dadosDaJogada(this.jogada, Date.now()));
    if (this.atrasada) return;
    this.avisoJogada ??= setTimeout(() => {
      this.avisoJogada = null;
      this.atrasada = true;
      this.atualizar();
    }, MS_AVISAR_JOGADA);
  }

  private pararAviso(): void {
    if (this.avisoJogada != null) clearTimeout(this.avisoJogada);
    this.avisoJogada = null;
  }

  private largarJogada(): void {
    this.pararAviso();
    this.atrasada = false;
    if (!this.jogada) return;
    this.jogada = null;
    try {
      sessionStorage.removeItem(PREFIXO_JOGADA + this.codigo);
    } catch {
      // Nada guardado.
    }
  }

  /** IMP-10.9: o papel que este aparelho confirmou, se for o da rodada na tela. */
  papelParaRever(tela: TelaConvidado): PapelVisto | null {
    return this.papel && podeRever(this.papel, this.codigo, tela) ? this.papel : null;
  }

  private guardarPapel(): void {
    const papel = papelDaTela(this.codigo, this.tela);
    if (!papel) return;
    this.papel = papel;
    try {
      localStorage.setItem(CHAVE_PAPEL, JSON.stringify(papel));
    } catch {
      // Continua guardado em memória.
    }
  }

  private largarPapel(): void {
    if (this.papel?.codigo !== this.codigo) return;
    this.papel = null;
    try {
      localStorage.removeItem(CHAVE_PAPEL);
    } catch {
      // Nada guardado.
    }
  }

  private receberTela(tela: TelaConvidado, dono: DonoDaTela | null): void {
    this.tela = tela;
    this.dono = dono;
    const destino = this.jogada && aoReceberTela(this.jogada, tela);
    if (destino === 'reenviar') this.enviarJogada();
    else if (destino === 'largar') this.largarJogada();
    // Sem jogador ligado, ou com um papel que ainda não foi confirmado aqui, o guardado é de antes.
    if (tela.tela === 'nome' || (tela.tela === 'impostor-revelar' && !this.jogada)) {
      this.largarPapel();
    }
    this.mostrar('tela');
  }

  private mostrar(fase: 'tela' | 'aguardando-host' | 'sem-conexao'): void {
    const { tela, dono, jogada } = this;
    const guardada =
      jogada !== null &&
      momentoDaTela(tela) === jogada.momento &&
      (fase !== 'tela' || this.atrasada);
    if (fase !== 'tela') this.definir({ fase, tela, dono, guardada });
    else if (tela) this.definir({ fase, tela, dono, guardada });
  }

  private atualizar(): void {
    const { fase } = this.estado;
    if (fase === 'tela' || fase === 'aguardando-host' || fase === 'sem-conexao') this.mostrar(fase);
  }

  /** Partes da sessão, para quem aceitou ser o host (RF-14.15). `null` para de receber. */
  receberPartes(ouvinte: ((parte: ParteSessao) => void) | null): void {
    this.aoReceberParte = ouvinte;
  }

  private enviarSaida(): void {
    if (this.pronta && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ t: 'sair' }));
    }
  }

  private conectar(): void {
    if (!this.ativa || this.ws) return;
    const ws = new WebSocket(`${enderecoSala().replace(/^http/, 'ws')}/api/sala/${this.codigo}`);
    this.ws = ws;
    ws.onopen = () => {
      if (ws !== this.ws) return;
      ws.send(JSON.stringify({ t: 'ola-convidado', v: VERSAO_PROTOCOLO, aparelho: this.chave }));
    };
    ws.onmessage = (evento) => {
      if (ws !== this.ws) return;
      this.timers.respondeu();
      if (evento.data === PONG) return;
      const m = lerMensagemDaSala(String(evento.data));
      if (!m) return;
      if (m.t === 'pronto-convidado') {
        this.pronta = true;
        this.timers.confirmouConexao(() => {
          if (ws === this.ws && ws.readyState === WebSocket.OPEN) ws.send(PING);
        });
        if (this.estado.fase === 'saindo') this.enviarSaida();
        else this.aoMudarHost(m.host);
      } else if (this.estado.fase === 'saindo') {
        return;
      } else if (m.t === 'host') {
        this.aoMudarHost(m.conectado);
      } else if (m.t === 'dados') {
        if (this.tela?.tela === 'quem-e-mais-provavel') {
          const reply = readMostLikelyReply(m.dados);
          if (reply) {
            const id = reply.kind === 'view' ? reply.view.id : reply.gameId;
            if (id === this.tela.id)
              for (const listener of this.respostasMostLikely) listener(reply);
            return;
          }
        }
        const parte = lerParte(m.dados);
        if (parte) {
          this.aoReceberParte?.(parte);
          return;
        }
        const tela = lerTelaConvidado(m.dados);
        if (tela) this.receberTela(tela, lerDono(m.dados));
        else if (temTela(m.dados)) {
          // A tela anterior já não vale. A jogada guardada fica para a versão nova da página.
          this.tela = null;
          this.definir({ fase: 'desatualizado' });
        }
      }
    };
    ws.onclose = (evento) => {
      if (ws !== this.ws) return;
      this.ws = null;
      this.pronta = false;
      this.timers.desconectou();
      if (!this.ativa) return;
      const fim = FINS[evento.code];
      if (fim) {
        this.ativa = false;
        // A mesma pessoa continua em outra aba; nos outros casos, a jogada não vale mais.
        if (fim === 'outra-aba') this.pararAviso();
        else {
          this.largarJogada();
          this.largarPapel();
        }
        this.definir({ fase: 'fim', motivo: fim });
        return;
      }
      if (this.estado.fase !== 'saindo') this.mostrar('sem-conexao');
      if (this.ativa) this.timers.agendarReconexao(() => this.conectar());
    };
  }

  /** Sem host, espera por ele (RF-14.9); com host, a última tela até chegar a nova. */
  private aoMudarHost(conectado: boolean): void {
    if (!conectado) this.mostrar('aguardando-host');
    else if (this.tela) this.mostrar('tela');
    else this.definir({ fase: 'conectando' });
  }
}
