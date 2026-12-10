import { expect, test } from './fixtures';
import { FECHAMENTO, VERSAO_PROTOCOLO } from '../src/domain/online/protocolo';

/**
 * Sala do modo online (RF-14) rodando de verdade no `wrangler dev` (porta 8787, ver
 * playwright.config.ts). Conversa direto com a sala por WebSocket, sem abrir o app.
 */
const SALA = 'http://127.0.0.1:8787/api/sala';

test.skip(({ browserName }) => browserName !== 'chromium', 'A sala não depende do navegador.');

type Mensagem = Record<string, unknown>;

/** Conexão de teste: guarda as mensagens recebidas e o código de fechamento. */
class Conexao {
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

async function abrirSala(): Promise<{ codigo: string; chaveHost: string }> {
  const r = await fetch(SALA, { method: 'POST' });
  expect(r.status).toBe(201);
  return r.json();
}

async function host(codigo: string, chave: string): Promise<[Conexao, Mensagem]> {
  const c = new Conexao(codigo);
  await c.enviar({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave });
  return [c, await c.proxima()];
}

async function convidado(codigo: string, chave: string): Promise<[Conexao, Mensagem]> {
  const c = new Conexao(codigo);
  await c.enviar({ t: 'ola-convidado', v: VERSAO_PROTOCOLO, aparelho: chave });
  return [c, await c.proxima()];
}

const CHAVE_A = 'a'.repeat(32);
const CHAVE_B = 'b'.repeat(32);

test('host e convidado trocam mensagens pela sala (RF-14.7, RF-14.8)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  expect(codigo).toMatch(/^[2-9A-HJ-NP-Z]{5}$/);

  const [h, prontoHost] = await host(codigo, chaveHost);
  expect(prontoHost).toEqual({ t: 'pronto-host', aparelhos: [] });

  const [a, prontoA] = await convidado(codigo, CHAVE_A);
  expect(prontoA).toMatchObject({ t: 'pronto-convidado', host: true });
  const idA = prontoA.aparelho as string;
  expect(idA).toMatch(/^[0-9a-f]{12}$/);
  expect(await h.proxima()).toEqual({ t: 'entrou', aparelho: idA });

  const [b, prontoB] = await convidado(codigo, CHAVE_B);
  const idB = prontoB.aparelho as string;
  expect(await h.proxima()).toEqual({ t: 'entrou', aparelho: idB });

  // Segredo só para o aparelho A.
  await h.enviar({ t: 'para', aparelho: idA, dados: { palavra: 'praia' } });
  expect(await a.proxima()).toEqual({ t: 'dados', dados: { palavra: 'praia' } });
  await h.enviar({ t: 'para', aparelho: idB, dados: { impostor: true } });
  expect(await b.proxima()).toEqual({ t: 'dados', dados: { impostor: true } });

  await a.enviar({ t: 'enviar', dados: { voto: 'B' } });
  expect(await h.proxima()).toEqual({ t: 'de', aparelho: idA, dados: { voto: 'B' } });

  // "Está vivo?" respondido pela Cloudflare.
  await a.enviar('ping');
  expect(await a.proxima()).toEqual({ t: 'pong' });

  await h.enviar({ t: 'fechar' });
  expect(await a.fechou).toBe(FECHAMENTO.encerrada);
  expect(await b.fechou).toBe(FECHAMENTO.encerrada);
  expect(await h.fechou).toBe(FECHAMENTO.encerrada);

  // Sala fechada não existe mais (RF-14.11).
  const [, , fechouDepois] = await (async () => {
    const c = new Conexao(codigo);
    await c.enviar({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave: chaveHost });
    return [c, null, await c.fechou] as const;
  })();
  expect(fechouDepois).toBe(FECHAMENTO.naoExiste);
});

test('só quem tem a chave entra como host (RF-14.13)', async () => {
  const { codigo } = await abrirSala();
  const c = new Conexao(codigo);
  await c.enviar({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave: 'f'.repeat(32) });
  expect(await c.fechou).toBe(FECHAMENTO.chaveInvalida);

  const semSala = new Conexao('ZZZZZ');
  await semSala.enviar({ t: 'ola-convidado', v: VERSAO_PROTOCOLO, aparelho: CHAVE_A });
  expect(await semSala.fechou).toBe(FECHAMENTO.naoExiste);
});

test('convidado volta como o mesmo aparelho e o host pode desligá-lo (RF-14.4, RF-14.9)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h] = await host(codigo, chaveHost);
  const [a1, pronto1] = await convidado(codigo, CHAVE_A);
  const id = pronto1.aparelho as string;
  expect(await h.proxima()).toEqual({ t: 'entrou', aparelho: id });

  // Recarregou a página: a conexão nova substitui a antiga, com o mesmo id.
  const [a2, pronto2] = await convidado(codigo, CHAVE_A);
  expect(pronto2.aparelho).toBe(id);
  expect(await a1.fechou).toBe(FECHAMENTO.substituida);

  await h.enviar({ t: 'desligar', aparelho: id });
  expect(await a2.fechou).toBe(FECHAMENTO.desligado);
  expect(await h.proxima()).toEqual({ t: 'saiu', aparelho: id });
  h.fechar();
});

test('convidados sabem quando o host cai e volta (RF-14.9)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h1] = await host(codigo, chaveHost);
  const [a, pronto] = await convidado(codigo, CHAVE_A);
  await h1.proxima(); // entrou

  h1.fechar();
  expect(await a.proxima()).toEqual({ t: 'host', conectado: false });

  const [h2, prontoHost] = await host(codigo, chaveHost);
  expect(prontoHost).toEqual({ t: 'pronto-host', aparelhos: [pronto.aparelho] });
  expect(await a.proxima()).toEqual({ t: 'host', conectado: true });

  // Mensagem fora do formato derruba só quem mandou, e o host fica sabendo.
  await a.enviar({ t: 'fechar' });
  expect(await a.fechou).toBe(FECHAMENTO.mensagemInvalida);
  expect(await h2.proxima()).toEqual({ t: 'saiu', aparelho: pronto.aparelho });
  await h2.enviar({ t: 'fechar' });
  expect(await h2.fechou).toBe(FECHAMENTO.encerrada);
});
