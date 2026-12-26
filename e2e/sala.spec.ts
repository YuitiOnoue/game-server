import { expect, test } from '@playwright/test';
import { FECHAMENTO, MAX_NOVAS, VERSAO_PROTOCOLO } from '../src/domain/online/protocolo';
import { RAJADA_CONVIDADO } from '../src/domain/online/ritmo';
import { Conexao, SALA, type Mensagem } from './sala-helpers';

/**
 * Sala do modo online (RF-14) rodando de verdade no `wrangler dev` (porta 8787, ver
 * playwright.config.ts). Usa a fixture base porque o protocolo roda no Node sem página.
 */

test.skip(({ browserName }) => browserName !== 'chromium', 'A sala não depende do navegador.');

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

test('quem assume a sala troca a chave e tranca o host anterior (RF-14.15)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [antigo] = await host(codigo, chaveHost);
  const nova = 'c'.repeat(32);
  const assumir = async () => {
    const c = new Conexao(codigo);
    await c.enviar({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave: chaveHost, nova });
    return [c, await c.proxima()] as const;
  };
  const [primeiro, pronto] = await assumir();
  expect(pronto).toEqual({ t: 'pronto-host', aparelhos: [] });
  expect(await antigo.fechou).toBe(FECHAMENTO.substituida);

  // Repetir o pedido vale: a confirmação pode ter se perdido na rede.
  const [segundo, deNovo] = await assumir();
  expect(deNovo).toEqual({ t: 'pronto-host', aparelhos: [] });
  expect(await primeiro.fechou).toBe(FECHAMENTO.substituida);

  // A chave antiga não derruba o novo host.
  const intruso = new Conexao(codigo);
  await intruso.enviar({ t: 'ola-host', v: VERSAO_PROTOCOLO, chave: chaveHost });
  expect(await intruso.fechou).toBe(FECHAMENTO.chaveInvalida);
  await segundo.enviar({ t: 'fechar' });
  expect(await segundo.fechou).toBe(FECHAMENTO.encerrada);
});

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

test('conexões que não se apresentam não trancam a sala (RF-14.13)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h1] = await host(codigo, chaveHost);
  const mudas: Conexao[] = [];
  for (let i = 0; i < MAX_NOVAS + 2; i++) {
    const muda = new Conexao(codigo);
    await muda.aberta();
    mudas.push(muda);
  }
  expect(await mudas[0].fechou).toBe(FECHAMENTO.semApresentacao);

  // Convidado entra, e o host cai e volta, mesmo com as mudas abertas.
  const [, pronto] = await convidado(codigo, CHAVE_A);
  expect(pronto).toMatchObject({ t: 'pronto-convidado', host: true });
  h1.fechar();
  await h1.fechou;
  const [h2, prontoHost] = await host(codigo, chaveHost);
  expect(prontoHost).toEqual({ t: 'pronto-host', aparelhos: [pronto.aparelho] });
  await h2.enviar({ t: 'fechar' });
  expect(await h2.fechou).toBe(FECHAMENTO.encerrada);
});

test('convidado que manda mensagens demais é desconectado (RF-14.13)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h] = await host(codigo, chaveHost);
  const [a, pronto] = await convidado(codigo, CHAVE_A);
  const aparelho = pronto.aparelho;
  expect(await h.proxima()).toEqual({ t: 'entrou', aparelho });
  for (let i = 0; i < 500; i++) await a.enviar({ t: 'enviar', dados: i });
  expect(await a.fechou).toBe(FECHAMENTO.excesso);
  let recebidas = 0;
  while ((await h.proxima()).t === 'de') recebidas++;
  expect(recebidas).toBeGreaterThanOrEqual(RAJADA_CONVIDADO);
  expect(recebidas).toBeLessThan(200);
  await h.enviar({ t: 'fechar' });
  expect(await h.fechou).toBe(FECHAMENTO.encerrada);
});

test('a chave provisória só serve para assumir, e some se a passagem falha (RF-14.15)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h] = await host(codigo, chaveHost);
  const nova = 'c'.repeat(32);
  const tentar = async (chaves: { chave: string; nova?: string }) => {
    const c = new Conexao(codigo);
    await c.enviar({ t: 'ola-host', v: VERSAO_PROTOCOLO, ...chaves });
    return c;
  };
  const pedir = async (c: Conexao) => {
    await c.enviar({ t: 'convite-host' });
    return (await c.proxima()).chave as string;
  };

  const cancelada = await pedir(h);
  await h.enviar({ t: 'cancelar-convite' });
  await h.enviar({ t: 'eco', dados: 1 });
  expect(await h.proxima()).toEqual({ t: 'eco', dados: 1 });
  expect(await (await tentar({ chave: cancelada, nova })).fechou).toBe(FECHAMENTO.chaveInvalida);

  // Host que caiu e voltou também cancela a passagem.
  const perdida = await pedir(h);
  const [h2] = await host(codigo, chaveHost);
  expect(await (await tentar({ chave: perdida, nova })).fechou).toBe(FECHAMENTO.chaveInvalida);

  const valida = await pedir(h2);
  expect(await (await tentar({ chave: valida })).fechou).toBe(FECHAMENTO.chaveInvalida);
  const novoHost = await tentar({ chave: valida, nova });
  expect(await novoHost.proxima()).toEqual({ t: 'pronto-host', aparelhos: [] });
  expect(await h2.fechou).toBe(FECHAMENTO.substituida);
  // Nem a chave antiga nem a provisória valem mais.
  for (const chave of [chaveHost, valida]) {
    const c = await tentar({ chave, nova: 'e'.repeat(32) });
    expect(await c.fechou).toBe(FECHAMENTO.chaveInvalida);
  }
  await novoHost.enviar({ t: 'fechar' });
  expect(await novoHost.fechou).toBe(FECHAMENTO.encerrada);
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
  expect(await h.proxima()).toEqual({ t: 'entrou', aparelho: id });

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

test('a jogada do host volta pela sala, na ordem de chegada com as dos convidados (RF-19.3)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h] = await host(codigo, chaveHost);
  const [a, pronto] = await convidado(codigo, CHAVE_A);
  const aparelho = pronto.aparelho;
  expect(await h.proxima()).toEqual({ t: 'entrou', aparelho });

  await a.enviar({ t: 'enviar', dados: 1 });
  expect(await h.proxima()).toEqual({ t: 'de', aparelho, dados: 1 });
  await h.enviar({ t: 'eco', dados: 2 });
  expect(await h.proxima()).toEqual({ t: 'eco', dados: 2 });

  // Só o host usa o eco, e o convidado não o recebe.
  await h.enviar({ t: 'para', aparelho, dados: 3 });
  expect(await a.proxima()).toEqual({ t: 'dados', dados: 3 });
  await a.enviar({ t: 'eco', dados: 4 });
  expect(await a.fechou).toBe(FECHAMENTO.mensagemInvalida);

  await h.enviar({ t: 'fechar' });
  expect(await h.fechou).toBe(FECHAMENTO.encerrada);
});

test('a sala confirma a saída de um aparelho sem depender de resposta do host (RF-14.4)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h] = await host(codigo, chaveHost);
  const [a, pronto] = await convidado(codigo, CHAVE_A);
  const aparelho = pronto.aparelho;
  expect(await h.proxima()).toEqual({ t: 'entrou', aparelho });

  // Host anterior entende nao-sou, mas não responde se ninguém escolheu um nome.
  await a.enviar({ t: 'sair' });
  expect(await a.fechou).toBe(FECHAMENTO.saiu);
  expect(await h.proxima()).toEqual({ t: 'de', aparelho, dados: { acao: 'nao-sou' } });
  expect(await h.proxima()).toEqual({ t: 'saiu', aparelho });

  await h.enviar({ t: 'fechar' });
  expect(await h.fechou).toBe(FECHAMENTO.encerrada);
});

test('a saída confirmada chega ao host mesmo se o convidado já fechou a página (RF-14.4)', async () => {
  const { codigo, chaveHost } = await abrirSala();
  const [h1] = await host(codigo, chaveHost);
  const [a, pronto] = await convidado(codigo, CHAVE_A);
  const aparelho = pronto.aparelho;
  expect(await h1.proxima()).toEqual({ t: 'entrou', aparelho });

  h1.fechar();
  expect(await a.proxima()).toEqual({ t: 'host', conectado: false });
  await a.enviar({ t: 'sair' });
  expect(await a.fechou).toBe(FECHAMENTO.saiu);

  const [h2, saida] = await host(codigo, chaveHost);
  expect(saida).toEqual({ t: 'de', aparelho, dados: { acao: 'nao-sou' } });
  expect(await h2.proxima()).toEqual({ t: 'pronto-host', aparelhos: [] });
  h2.fechar();
  await h2.fechou;

  const [h3, prontoHost] = await host(codigo, chaveHost);
  expect(prontoHost).toEqual({ t: 'pronto-host', aparelhos: [] });
  await h3.enviar({ t: 'fechar' });
  expect(await h3.fechou).toBe(FECHAMENTO.encerrada);
});
