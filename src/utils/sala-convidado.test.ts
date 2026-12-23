/** @jest-environment node */
import { FECHAMENTO, PING } from '../domain/online/protocolo';
import { SalaConvidado } from './sala-convidado';

class Socket {
  static OPEN = 1;
  static created: Socket[] = [];
  readyState = 0;
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: (event: { code: number }) => void;
  send = jest.fn();
  close = jest.fn();

  constructor() {
    Socket.created.push(this);
  }

  open() {
    this.readyState = Socket.OPEN;
    this.onopen?.();
  }

  confirm() {
    this.onmessage?.({
      data: JSON.stringify({ t: 'pronto-convidado', aparelho: 'a'.repeat(12), host: true }),
    });
  }
}

describe('reconexão do convidado (RF-14.9)', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket')!;
  beforeEach(() => {
    jest.useFakeTimers();
    Socket.created = [];
    Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: Socket });
  });
  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(globalThis, 'WebSocket', original);
  });

  it('retoma imediatamente sem duplicar conexão e ignora eventos atrasados', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    const previous = Socket.created[0];
    previous.onclose?.({ code: 1006 });
    guest.reconectarAgora();
    guest.reconectarAgora();
    jest.advanceTimersByTime(1000);
    expect(Socket.created).toHaveLength(2);
    previous.open();
    previous.confirm();
    previous.onclose?.({ code: FECHAMENTO.encerrada });
    expect(previous.send).not.toHaveBeenCalled();
    expect(guest.getSnapshot().fase).toBe('sem-conexao');

    const current = Socket.created[1];
    current.open();
    current.confirm();
    jest.advanceTimersByTime(25000);
    expect(current.send.mock.calls.filter(([s]) => s === PING)).toHaveLength(1);

    guest.parar();
    jest.advanceTimersByTime(50000);
    expect(current.close).toHaveBeenCalledTimes(1);
    expect(Socket.created).toHaveLength(2);
    expect(current.send.mock.calls.filter(([s]) => s === PING)).toHaveLength(1);
  });

  it('encerra definitivamente com o motivo da sala', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    Socket.created[0].onclose?.({ code: FECHAMENTO.encerrada });
    guest.reconectarAgora();
    jest.advanceTimersByTime(20000);
    expect(Socket.created).toHaveLength(1);
    expect(guest.getSnapshot()).toEqual({ fase: 'fim', motivo: 'encerrada' });
  });
});
