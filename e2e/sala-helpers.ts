/** Sala do modo online (RF-14) no `wrangler dev` (porta 8787, ver playwright.config.ts). */
export const SALA = 'http://127.0.0.1:8787/api/sala';

export type Mensagem = Record<string, unknown>;

/** Conexão de teste: guarda as mensagens recebidas e o código de fechamento. */
export class Conexao {
  private recebidas: Mensagem[] = [];
  private esperando: ((m: Mensagem) => void)[] = [];
  readonly fechou: Promise<number>;
  private ws: WebSocket;

  constructor(codigo: string) {
    this.ws = new WebSocket(`${SALA.replace('http', 'ws')}/${codigo}`);
    this.ws.addEventListener('message', (e) => {
      const m = e.data === 'pong' ? { t: 'pong' } : (JSON.parse(String(e.data)) as Mensagem);
      const quem = this.esperando.shift();
      if (quem) quem(m);
      else this.recebidas.push(m);
    });
    this.fechou = new Promise((resolve) =>
      this.ws.addEventListener('close', (e) => resolve(e.code)),
    );
  }

  aberta(): Promise<void> {
    return new Promise((resolve) => this.ws.addEventListener('open', () => resolve()));
  }

  async enviar(m: Mensagem | string): Promise<void> {
    if (this.ws.readyState !== WebSocket.OPEN) await this.aberta();
    this.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  }

  /** Próxima mensagem recebida. */
  proxima(): Promise<Mensagem> {
    const ja = this.recebidas.shift();
    if (ja) return Promise.resolve(ja);
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Nenhuma mensagem em 5 s')), 5000);
      this.esperando.push((m) => {
        clearTimeout(t);
        resolve(m);
      });
    });
  }

  fechar(): void {
    this.ws.close();
  }
}

/** Conecta como convidado e devolve a conexão e a mensagem "pronto-convidado". */
export async function entrarComoConvidado(
  codigo: string,
  chave: string,
): Promise<[Conexao, Mensagem]> {
  const c = new Conexao(codigo);
  await c.enviar({ t: 'ola-convidado', v: 1, aparelho: chave });
  return [c, await c.proxima()];
}
