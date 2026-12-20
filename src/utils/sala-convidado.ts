import { enderecoSala } from '@/constants/online';
import { lerTelaConvidado, type AcaoConvidado, type TelaConvidado } from '@/domain/online/lobby';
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

/** Por que a conexão do convidado terminou. */
export type FimConvidado =
  'encerrada' | 'nao-existe' | 'desligado' | 'outra-aba' | 'cheia' | 'saiu';

export type EstadoConvidado =
  | { fase: 'conectando' }
  | { fase: 'sem-conexao' }
  | { fase: 'aguardando-host'; tela: TelaConvidado | null }
  | { fase: 'tela'; tela: TelaConvidado }
  | { fase: 'fim'; motivo: FimConvidado };

const CHAVE_APARELHO = 'auxiliar-jogos:aparelho';
const INTERVALO_PING = 25_000;
const ESPERA_MAXIMA = 15_000;
const SAIU = { fase: 'fim', motivo: 'saiu' } as const;

/**
 * Chave deste navegador (RF-14.9): fica guardada para o convidado que recarrega ou fecha a
 * página voltar como o mesmo jogador. Não identifica a pessoa; só a sala a vê.
 */
export function chaveDoAparelho(): string {
  const guardada = globalThis.localStorage?.getItem(CHAVE_APARELHO);
  if (chaveValida(guardada)) return guardada;
  const nova = chaveDeBytes(crypto.getRandomValues(new Uint8Array(BYTES_CHAVE)));
  globalThis.localStorage?.setItem(CHAVE_APARELHO, nova);
  return nova;
}

const FINS: Partial<Record<number, FimConvidado>> = {
  [FECHAMENTO.encerrada]: 'encerrada',
  [FECHAMENTO.naoExiste]: 'nao-existe',
  [FECHAMENTO.desligado]: 'desligado',
  [FECHAMENTO.substituida]: 'outra-aba',
  [FECHAMENTO.cheia]: 'cheia',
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
  private tentativas = 0;
  private timerReconectar: ReturnType<typeof setTimeout> | null = null;
  private timerPing: ReturnType<typeof setInterval> | null = null;
  private ativa = false;
  private hostConectado = false;
  private saiu = false;
  private saidaPendente = false;

  constructor(
    private readonly codigo: string,
    private readonly chave: string,
  ) {}

  subscribe = (ouvinte: () => void) => {
    this.ouvintes.add(ouvinte);
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  };

  getSnapshot = () => (this.saiu ? SAIU : this.estado);

  private get chaveSaida(): string {
    return `${CHAVE_APARELHO}:sair:${this.codigo}`;
  }

  private definir(estado: EstadoConvidado) {
    this.estado = estado;
    for (const ouvinte of this.ouvintes) ouvinte();
  }

  iniciar(): void {
    this.ativa = true;
    this.saidaPendente = globalThis.localStorage?.getItem(this.chaveSaida) === '1';
    this.tentativas = 0;
    this.definir({ fase: 'conectando' });
    this.conectar();
  }

  parar(): void {
    this.ativa = false;
    this.hostConectado = false;
    this.limpar();
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  /** RF-14.4: solta o jogador mesmo se o host só receber o pedido ao voltar. */
  sair(): void {
    this.saiu = true;
    this.saidaPendente = true;
    globalThis.localStorage?.setItem(this.chaveSaida, '1');
    this.tela = null;
    this.definir(this.estado);
    if (this.hostConectado) this.enviar({ acao: 'nao-sou' });
  }

  /** Volta a conectar na hora (a rede voltou ou a página voltou a aparecer). */
  reconectarAgora(): void {
    if (!this.ativa || this.estado.fase !== 'sem-conexao') return;
    if (this.timerReconectar) clearTimeout(this.timerReconectar);
    this.timerReconectar = null;
    this.conectar();
  }

  enviar(acao: AcaoConvidado | Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ t: 'enviar', dados: acao }));
    }
  }

  private conectar(): void {
    const ws = new WebSocket(`${enderecoSala().replace(/^http/, 'ws')}/api/sala/${this.codigo}`);
    this.ws = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ t: 'ola-convidado', v: VERSAO_PROTOCOLO, aparelho: this.chave }));
    };
    ws.onmessage = (evento) => {
      if (ws !== this.ws || evento.data === PONG) return;
      const m = lerMensagemDaSala(String(evento.data));
      if (!m) return;
      if (m.t === 'pronto-convidado') {
        this.tentativas = 0;
        this.iniciarPing();
        this.aoMudarHost(m.host);
      } else if (m.t === 'host') {
        this.aoMudarHost(m.conectado);
      } else if (m.t === 'dados') {
        const tela = lerTelaConvidado(m.dados);
        if (!tela) return;
        if (this.saidaPendente) {
          // A escolha de nome confirma que o host já soltou este aparelho.
          if (tela.tela !== 'nome') return;
          this.saidaPendente = false;
          globalThis.localStorage?.removeItem(this.chaveSaida);
          if (this.saiu) {
            this.parar();
            return;
          }
        }
        this.tela = tela;
        this.definir({ fase: 'tela', tela });
      }
    };
    ws.onclose = (evento) => {
      if (ws !== this.ws) return;
      this.ws = null;
      this.hostConectado = false;
      this.limpar();
      if (!this.ativa) return;
      const fim = FINS[evento.code];
      if (fim) {
        this.ativa = false;
        this.definir({ fase: 'fim', motivo: fim });
        return;
      }
      this.definir({ fase: 'sem-conexao' });
      const espera = Math.min(ESPERA_MAXIMA, 1000 * 2 ** this.tentativas++);
      this.timerReconectar = setTimeout(() => {
        this.timerReconectar = null;
        if (this.ativa) this.conectar();
      }, espera);
    };
  }

  /** Sem host, espera por ele (RF-14.9); com host, a última tela até chegar a nova. */
  private aoMudarHost(conectado: boolean): void {
    this.hostConectado = conectado;
    if (!conectado) this.definir({ fase: 'aguardando-host', tela: this.tela });
    else if (this.saidaPendente) this.enviar({ acao: 'nao-sou' });
    else if (this.tela) this.definir({ fase: 'tela', tela: this.tela });
    else this.definir({ fase: 'conectando' });
  }

  private iniciarPing(): void {
    if (this.timerPing) clearInterval(this.timerPing);
    this.timerPing = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(PING);
    }, INTERVALO_PING);
  }

  private limpar(): void {
    if (this.timerPing) clearInterval(this.timerPing);
    this.timerPing = null;
    if (this.timerReconectar) clearTimeout(this.timerReconectar);
    this.timerReconectar = null;
  }
}
