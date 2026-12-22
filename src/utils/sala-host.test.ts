/** @jest-environment node */
import { AppState } from 'react-native';

import { FECHAMENTO, PING } from '../domain/online/protocolo';
import type { AppDatabase } from '../db/types';
import { SalaHost } from './sala-host';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));
jest.mock('../db/sessions-repository', () => ({
  sessionByIdQuery: () => ({ get: () => ({ status: 'open' }) }),
}));
jest.mock('./registro-host', () => ({
  registroHost: { getItemSync: jest.fn(), setItemSync: jest.fn(), removeItemSync: jest.fn() },
}));

class Socket {
  static OPEN = 1;
  static made: Socket[] = [];
  readyState = 0;
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: (event: { code: number }) => void;
  send = jest.fn();
  close = jest.fn();

  constructor() {
    Socket.made.push(this);
  }

  confirm() {
    this.readyState = Socket.OPEN;
    this.onopen?.();
    this.onmessage?.({ data: JSON.stringify({ t: 'pronto-host', aparelhos: [] }) });
  }
}

describe('reconexão do host (RF-14.9)', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket')!;
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch')!;
  beforeEach(() => {
    jest.useFakeTimers();
    Socket.made = [];
    Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: Socket });
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: jest.fn().mockResolvedValue({
        status: 201,
        json: async () => ({ codigo: 'ABCDE', chaveHost: 'a'.repeat(32) }),
      }),
    });
    jest.mocked(AppState.addEventListener).mockClear();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    Object.defineProperty(globalThis, 'WebSocket', original);
    Object.defineProperty(globalThis, 'fetch', originalFetch);
  });

  it('volta ao primeiro plano com uma conexão, ignora eventos antigos e interrompe o ping', async () => {
    const sala = new SalaHost();
    const jogadores = [{ id: 1, name: 'Ana' }];
    await expect(sala.abrir({} as AppDatabase, 1, jogadores, 1)).resolves.toBe(true);

    const old = Socket.made[0];
    old.confirm();
    old.onclose?.({ code: 1006 });
    const appState = jest.mocked(AppState.addEventListener).mock.calls[0][1];
    appState('active');
    appState('active');
    jest.advanceTimersByTime(1000);
    expect(Socket.made).toHaveLength(2);

    old.send.mockClear();
    old.onopen?.();
    old.onclose?.({ code: FECHAMENTO.encerrada });
    expect(old.send).not.toHaveBeenCalled();

    const current = Socket.made[1];
    current.confirm();
    jest.advanceTimersByTime(25000);
    expect(current.send.mock.calls.filter(([message]) => message === PING)).toHaveLength(1);

    current.onclose?.({ code: FECHAMENTO.encerrada });
    appState('active');
    jest.advanceTimersByTime(50000);
    expect(Socket.made).toHaveLength(2);
    expect(current.send.mock.calls.filter(([message]) => message === PING)).toHaveLength(1);
    expect(sala.getSnapshot()).toMatchObject({ fase: 'fechada', motivo: 'encerrada' });
  });
});
