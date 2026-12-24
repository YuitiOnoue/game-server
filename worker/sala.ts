/**
 * Sala do modo online (RF-14): um Durable Object por código de sala.
 *
 * Repassa mensagens entre o host e os aparelhos dos convidados (RF-14.7). Guarda o hash da
 * chave do host e as saídas ainda não entregues ao host. Quem está conectado fica nos sockets
 * (anexos), que sobrevivem à hibernação. Nada do jogo é gravado (RF-14.11).
 */
import { DurableObject } from 'cloudflare:workers';

import {
  BYTES_CHAVE,
  FECHAMENTO,
  MAX_CONVIDADOS,
  MAX_NOVAS,
  MINUTOS_SEM_HOST,
  PING,
  PONG,
  bytesUtf8,
  chaveDeBytes,
  hex,
  idPublicoDeHash,
  lerMensagemParaSala,
  maxBytes,
  type CodigoFechamento,
  type MensagemDaSala,
  type Papel,
} from '../src/domain/online/protocolo';
import { RitmoConvidados } from '../src/domain/online/ritmo';

/** O que fica anexado a cada conexão. */
type Anexo = { papel: Papel; aparelho?: string; desde?: number };

/** `hashConvite`: chave provisória de uma passagem de host em andamento (RF-14.15). */
type Registro = { hashChaveHost: string; hashConvite?: string };

const CHAVE_REGISTRO = 'sala';
const PREFIXO_SAIDA = 'saida:';
/** WebSocket.readyState de uma conexão aberta. */
const ABERTA = 1;
const MS_SEM_HOST = MINUTOS_SEM_HOST * 60 * 1000;

async function sha256(texto: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
}

export class Sala extends DurableObject {
  private readonly ritmo = new RitmoConvidados();

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    // Responde o "está vivo?" sem acordar a sala nem contar como pedido.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/criar' && request.method === 'POST') return this.criar(request);
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Esperava WebSocket', { status: 426 });
    }
    this.abrirVaga();
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({ papel: 'novo', desde: Date.now() } satisfies Anexo);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  /**
   * RF-14.13: quem conecta e não se apresenta não tranca a sala. Com muitas conexões assim, a mais
   * antiga sai, e o host e os convidados sempre conseguem entrar.
   */
  private abrirVaga(): void {
    const desde = (c: WebSocket) => (c.deserializeAttachment() as Anexo).desde ?? 0;
    const novas = this.conexoes('novo').sort((a, b) => desde(a) - desde(b));
    for (const c of novas.slice(0, Math.max(0, novas.length - MAX_NOVAS + 1))) {
      this.fechar(c, FECHAMENTO.semApresentacao);
    }
  }

  /** Abre a sala com o hash da chave do host. 409 se o código já está em uso. */
  private async criar(request: Request): Promise<Response> {
    if (await this.ctx.storage.get<Registro>(CHAVE_REGISTRO)) {
      return new Response('Código em uso', { status: 409 });
    }
    const chaveHost = await request.text();
    await this.ctx.storage.put<Registro>(CHAVE_REGISTRO, {
      hashChaveHost: hex(await sha256(chaveHost)),
    });
    // Se o host nunca se conectar, a sala some sozinha (RF-14.10).
    await this.ctx.storage.setAlarm(Date.now() + MS_SEM_HOST);
    return new Response(null, { status: 201 });
  }

  async webSocketMessage(ws: WebSocket, mensagem: string | ArrayBuffer): Promise<void> {
    const anexo = ws.deserializeAttachment() as Anexo;
    if (typeof mensagem !== 'string' || bytesUtf8(mensagem) > maxBytes(anexo.papel)) {
      return this.expulsar(ws);
    }
    if (anexo.aparelho && !this.ritmo.permite(anexo.aparelho, Date.now())) {
      return this.expulsar(ws, FECHAMENTO.excesso);
    }
    const m = lerMensagemParaSala(mensagem, anexo.papel);
    if (!m) return this.expulsar(ws);

    switch (m.t) {
      case 'ola-host': {
        // Resumos antes de ler o registro: nada pode trocar a chave entre a leitura e a gravação.
        const hashNova = m.nova === undefined ? null : hex(await sha256(m.nova));
        const hashChave = hex(await sha256(m.chave));
        const registro = await this.ctx.storage.get<Registro>(CHAVE_REGISTRO);
        if (!registro) return this.fechar(ws, FECHAMENTO.naoExiste);
        // RF-14.15: se a resposta se perdeu, o novo host repete o pedido com a chave já trocada.
        // A chave provisória só vale para assumir a sala, trocando a chave.
        const assume = hashNova !== null && hashChave === registro.hashConvite;
        if (
          hashNova !== registro.hashChaveHost &&
          hashChave !== registro.hashChaveHost &&
          !assume
        ) {
          return this.fechar(ws, FECHAMENTO.chaveInvalida);
        }
        // Com o host de volta ou trocado, uma chave provisória pendente deixa de valer.
        if (hashNova !== null || registro.hashConvite) {
          await this.ctx.storage.put<Registro>(CHAVE_REGISTRO, {
            hashChaveHost: hashNova ?? registro.hashChaveHost,
          });
        }
        await this.ctx.storage.deleteAlarm();
        const saidas = await this.ctx.storage.list<boolean>({ prefix: PREFIXO_SAIDA });
        for (const outro of this.conexoes('host', ws)) this.fechar(outro, FECHAMENTO.substituida);
        ws.serializeAttachment({ papel: 'host' } satisfies Anexo);
        // Solta os vínculos antes de o host enviar as telas da partida aos aparelhos que voltaram.
        const entregas: Promise<boolean>[] = [];
        for (const chave of saidas.keys()) {
          if (this.repassarSaida(ws, chave.slice(PREFIXO_SAIDA.length))) {
            entregas.push(this.ctx.storage.delete(chave));
          }
        }
        this.enviar(ws, { t: 'pronto-host', aparelhos: this.aparelhosConectados() });
        for (const c of this.conexoes('convidado')) this.enviar(c, { t: 'host', conectado: true });
        await Promise.all(entregas);
        return;
      }
      case 'ola-convidado': {
        if (!(await this.ctx.storage.get<Registro>(CHAVE_REGISTRO))) {
          return this.fechar(ws, FECHAMENTO.naoExiste);
        }
        const aparelho = idPublicoDeHash(await sha256(m.aparelho));
        // O mesmo aparelho voltando (recarregou a página) substitui a conexão antiga (RF-14.9).
        const antigas = this.conexoes('convidado', ws).filter(
          (c) => (c.deserializeAttachment() as Anexo).aparelho === aparelho,
        );
        for (const antiga of antigas) this.fechar(antiga, FECHAMENTO.substituida);
        if (this.aparelhosConectados(ws).length >= MAX_CONVIDADOS) {
          return this.fechar(ws, FECHAMENTO.cheia);
        }
        ws.serializeAttachment({ papel: 'convidado', aparelho } satisfies Anexo);
        const host = this.conexoes('host')[0];
        this.enviar(ws, { t: 'pronto-convidado', aparelho, host: Boolean(host) });
        // Mesmo voltando, o host fica sabendo: ele manda de novo a tela desse aparelho.
        if (host) this.enviar(host, { t: 'entrou', aparelho });
        return;
      }
      case 'para':
        for (const c of this.doAparelho(m.aparelho)) this.enviar(c, { t: 'dados', dados: m.dados });
        return;
      case 'desligar':
        for (const c of this.doAparelho(m.aparelho)) this.fechar(c, FECHAMENTO.desligado);
        this.enviar(ws, { t: 'saiu', aparelho: m.aparelho });
        return;
      case 'eco':
        this.enviar(ws, { t: 'eco', dados: m.dados });
        return;
      case 'convite-host':
      case 'cancelar-convite': {
        const chave = chaveDeBytes(crypto.getRandomValues(new Uint8Array(BYTES_CHAVE)));
        const hashConvite = hex(await sha256(chave));
        const registro = await this.ctx.storage.get<Registro>(CHAVE_REGISTRO);
        // Entre o pedido e a leitura, outro aparelho pode ter assumido a sala.
        if (!registro || (ws.deserializeAttachment() as Anexo).papel !== 'host') return;
        const { hashChaveHost } = registro;
        if (m.t === 'cancelar-convite') {
          await this.ctx.storage.put<Registro>(CHAVE_REGISTRO, { hashChaveHost });
          return;
        }
        await this.ctx.storage.put<Registro>(CHAVE_REGISTRO, { hashChaveHost, hashConvite });
        this.enviar(ws, { t: 'convite-host', chave });
        return;
      }
      case 'fechar':
        return this.encerrar();
      case 'sair': {
        const aparelho = anexo.aparelho;
        if (!aparelho) return this.expulsar(ws);
        const host = this.conexoes('host')[0];
        if (!host || !this.repassarSaida(host, aparelho)) {
          await this.ctx.storage.put(`${PREFIXO_SAIDA}${aparelho}`, true);
        }
        this.fechar(ws, FECHAMENTO.saiu);
        if (host) this.enviar(host, { t: 'saiu', aparelho });
        return;
      }
      case 'enviar': {
        const host = this.conexoes('host')[0];
        if (host && anexo.aparelho) {
          this.enviar(host, { t: 'de', aparelho: anexo.aparelho, dados: m.dados });
        }
        return;
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.saiu(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.saiu(ws);
  }

  /** Sem host por MINUTOS_SEM_HOST: fecha a sala (RF-14.10). */
  async alarm(): Promise<void> {
    if (this.conexoes('host').length === 0) await this.encerrar();
  }

  /** Avisa quem precisa saber que uma conexão caiu. */
  private async saiu(ws: WebSocket): Promise<void> {
    const anexo = ws.deserializeAttachment() as Anexo;
    if (anexo.papel === 'host' && this.conexoes('host', ws).length === 0) {
      for (const c of this.conexoes('convidado', ws)) {
        this.enviar(c, { t: 'host', conectado: false });
      }
      if (await this.ctx.storage.get(CHAVE_REGISTRO)) {
        await this.ctx.storage.setAlarm(Date.now() + MS_SEM_HOST);
      }
    }
    if (anexo.papel === 'convidado' && anexo.aparelho) {
      const aindaConectado = this.doAparelho(anexo.aparelho, ws).length > 0;
      const host = this.conexoes('host', ws)[0];
      if (host && !aindaConectado) this.enviar(host, { t: 'saiu', aparelho: anexo.aparelho });
    }
  }

  /** Mensagem inválida ou em excesso: avisa como uma queda e fecha a conexão. */
  private async expulsar(
    ws: WebSocket,
    codigo: CodigoFechamento = FECHAMENTO.mensagemInvalida,
  ): Promise<void> {
    await this.saiu(ws);
    this.fechar(ws, codigo);
  }

  /** Fecha a sala: avisa todos, desconecta e apaga o registro (RF-14.10, RF-14.11). */
  private async encerrar(): Promise<void> {
    for (const c of this.ctx.getWebSockets()) this.fechar(c, FECHAMENTO.encerrada);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  /** Conexões abertas com o papel dado, sem a conexão `exceto`. */
  private conexoes(papel: Papel, exceto?: WebSocket): WebSocket[] {
    return this.ctx
      .getWebSockets()
      .filter(
        (c) =>
          c !== exceto &&
          c.readyState === ABERTA &&
          (c.deserializeAttachment() as Anexo).papel === papel,
      );
  }

  private doAparelho(aparelho: string, exceto?: WebSocket): WebSocket[] {
    return this.conexoes('convidado', exceto).filter(
      (c) => (c.deserializeAttachment() as Anexo).aparelho === aparelho,
    );
  }

  private aparelhosConectados(exceto?: WebSocket): string[] {
    const ids = this.conexoes('convidado', exceto).map(
      (c) => (c.deserializeAttachment() as Anexo).aparelho as string,
    );
    return [...new Set(ids)];
  }

  /** Usa a ação já conhecida pelos hosts, inclusive no app instalado antes desta versão. */
  private repassarSaida(host: WebSocket, aparelho: string): boolean {
    return this.enviar(host, { t: 'de', aparelho, dados: { acao: 'nao-sou' } });
  }

  private enviar(ws: WebSocket, mensagem: MensagemDaSala): boolean {
    try {
      ws.send(JSON.stringify(mensagem));
      return true;
    } catch {
      // Conexão já fechando: quem caiu recebe o estado de novo ao voltar.
      return false;
    }
  }

  private fechar(ws: WebSocket, codigo: CodigoFechamento): void {
    // A conexão deixa de contar em qualquer papel antes de fechar.
    ws.serializeAttachment({ papel: 'novo' } satisfies Anexo);
    try {
      ws.close(codigo);
    } catch {
      // Já fechada.
    }
  }
}
