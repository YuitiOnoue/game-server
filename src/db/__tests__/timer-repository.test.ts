/**
 * @jest-environment node
 */
import { createChessClock } from '../../domain/chess-clock';
import { createPlayerClock, DEFAULT_TIMER_SETTINGS } from '../../domain/timer';
import { createSession } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import { getTimer, saveTimer } from '../timer-repository';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia']);
});

describe('timer da sessão (RF-04)', () => {
  it('começa com a configuração padrão', () => {
    expect(getTimer(db, sessionId)).toEqual({
      settings: DEFAULT_TIMER_SETTINGS,
      turnLeftMs: null,
      clock: null,
      chessClock: null,
    });
  });

  it('salva configuração, tempo por turno e relógio, cada sessão com o seu', () => {
    const other = createSession(db, 'Outra', ['Caio']);
    const settings = {
      ...DEFAULT_TIMER_SETTINGS,
      mode: 'player' as const,
      seconds: 300,
      alert: { vibrate: false, sound: true },
      resetOnPass: true,
    };
    saveTimer(db, sessionId, { settings });
    saveTimer(db, sessionId, { turnLeftMs: 12_000 });
    const clock = createPlayerClock([{ id: 1, name: 'Ana' }], 300, true);
    saveTimer(db, sessionId, { clock });
    const chessClock = createChessClock({ baseSeconds: 180, incrementSeconds: 2 });
    saveTimer(db, sessionId, { chessClock });

    expect(getTimer(db, sessionId)).toEqual({ settings, turnLeftMs: 12_000, clock, chessClock });
    expect(getTimer(db, other).clock).toBeNull();
    expect(getTimer(db, other).chessClock).toBeNull();

    saveTimer(db, sessionId, { clock: null, turnLeftMs: null, chessClock: null });
    expect(getTimer(db, sessionId)).toEqual({
      settings,
      turnLeftMs: null,
      clock: null,
      chessClock: null,
    });
  });
});
