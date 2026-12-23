/** @jest-environment node */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { FECHAMENTO, VERSAO_PROTOCOLO } from '../../src/domain/online/protocolo';
import { Sala } from '../sala';

jest.mock(
  'cloudflare:workers',
  () => ({
    DurableObject: class {
      ctx: unknown;

      constructor(context: unknown) {
        this.ctx = context;
      }
    },
  }),
  { virtual: true },
);

const key = 'a'.repeat(32);
const guestKey = 'b'.repeat(32);
const halfHour = 30 * 60_000;

class Socket {
  readyState = 1;
  attachment: unknown = { papel: 'novo' };
  messages: unknown[] = [];
  closeCode: number | null = null;

  serializeAttachment = (attachment: unknown) => {
    this.attachment = attachment;
  };
  deserializeAttachment = () => this.attachment;
  send = (text: string) => {
    this.messages.push(JSON.parse(text));
  };
  close = (code: number) => {
    this.readyState = 3;
    this.closeCode = code;
  };
  get ws() {
    return this as unknown as WebSocket;
  }
}

function setup() {
  const data = new Map<string, unknown>();
  const sockets: Socket[] = [];
  let alarmAt: number | null = null;
  const storage = {
    get: async (name: string) => data.get(name),
    put: async (name: string, value: unknown) => {
      data.set(name, value);
    },
    delete: async (name: string) => data.delete(name),
    deleteAll: async () => {
      data.clear();
    },
    list: async ({ prefix }: { prefix: string }) =>
      new Map([...data].filter(([k]) => k.startsWith(prefix))),
    setAlarm: async (time: number) => {
      alarmAt = time;
    },
    deleteAlarm: async () => {
      alarmAt = null;
    },
  };
  const context = {
    storage,
    getWebSockets: () => sockets.filter((s) => s.readyState === 1).map((s) => s.ws),
    setWebSocketAutoResponse: () => {},
  } as unknown as DurableObjectState;
  const sala = new Sala(context, {} as Cloudflare.Env);
  const create = () => sala.fetch(new Request('https://sala/criar', { method: 'POST', body: key }));
  const message = (socket: Socket, data: unknown) =>
    sala.webSocketMessage(socket.ws, JSON.stringify(data));
  async function connect(role: 'host' | 'convidado') {
    const socket = new Socket();
    sockets.push(socket);
    await message(
      socket,
      role === 'host'
        ? { t: 'ola-host', v: VERSAO_PROTOCOLO, chave: key }
        : { t: 'ola-convidado', v: VERSAO_PROTOCOLO, aparelho: guestKey },
    );
    return socket;
  }
  const disconnect = async (socket: Socket) => {
    socket.close(1000);
    await sala.webSocketClose(socket.ws);
  };
  return { data, alarmAt: () => alarmAt, create, connect, message, disconnect, sala };
}

describe('fechamento automático da sala (RF-14.10, RF-14.11)', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-21T00:00:00Z') });
    Object.defineProperty(globalThis, 'WebSocketRequestResponsePair', {
      configurable: true,
      value: class {},
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'WebSocketRequestResponsePair');
    jest.useRealTimers();
  });

  it('agenda o encerramento ao criar uma sala cujo host nunca entra', async () => {
    const room = setup();
    expect((await room.create()).status).toBe(201);
    expect(room.alarmAt()).toBe(Date.now() + halfHour);
    const guest = await room.connect('convidado');
    jest.advanceTimersByTime(halfHour);
    await room.sala.alarm();
    expect(guest.closeCode).toBe(FECHAMENTO.encerrada);
    expect(room.alarmAt()).toBeNull();
    expect(room.data.size).toBe(0);
    expect((await room.connect('convidado')).closeCode).toBe(FECHAMENTO.naoExiste);
  });

  it('só agenda ao perder o último host e cancela no retorno, mesmo com alarme tardio', async () => {
    const room = setup();
    await room.create();
    const first = await room.connect('host');
    expect(room.alarmAt()).toBeNull();
    const newer = await room.connect('host');
    expect(first.closeCode).toBe(FECHAMENTO.substituida);
    await room.sala.webSocketClose(first.ws);
    expect(room.alarmAt()).toBeNull();

    const guest = await room.connect('convidado');
    await room.disconnect(newer);
    expect(guest.messages.at(-1)).toEqual({ t: 'host', conectado: false });
    expect(room.alarmAt()).toBe(Date.now() + halfHour);
    await room.message(guest, { t: 'sair' });
    expect([...room.data.keys()].some((key) => key.startsWith('saida:'))).toBe(true);
    jest.advanceTimersByTime(halfHour - 1);
    const returned = await room.connect('host');
    expect(returned.messages.map((message) => (message as { t: string }).t)).toEqual([
      'de',
      'pronto-host',
    ]);
    expect(room.alarmAt()).toBeNull();
    expect([...room.data.keys()]).toEqual(['sala']);

    jest.advanceTimersByTime(1);
    await room.sala.alarm();
    expect(room.data.has('sala')).toBe(true);
    expect(returned.closeCode).toBeNull();
    const final = await room.connect('host');
    expect(final.messages).toEqual([{ t: 'pronto-host', aparelhos: [] }]);
  });

  it('limpa avisos pendentes ao vencer o prazo com o host desconectado', async () => {
    const room = setup();
    await room.create();
    const host = await room.connect('host');
    const guest = await room.connect('convidado');
    await room.disconnect(host);
    await room.message(guest, { t: 'sair' });
    expect(room.data.size).toBe(2);
    jest.advanceTimersByTime(halfHour);
    await room.sala.alarm();
    expect(room.data.size).toBe(0);
    expect(room.alarmAt()).toBeNull();
    expect((await room.connect('host')).closeCode).toBe(FECHAMENTO.naoExiste);
  });
});
