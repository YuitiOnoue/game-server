/**
 * @jest-environment node
 */
import { createChessClock, DEFAULT_TIMER_SETTINGS } from '../../domain/timer';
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
    });
  });

  it('salva configuração, tempo por turno e relógio, cada sessão com o seu', () => {
    const other = createSession(db, 'Outra', ['Caio']);
    const settings = {
      mode: 'chess' as const,
      seconds: 300,
      alert: { vibrate: false, sound: true },
    };
    saveTimer(db, sessionId, { settings });
    saveTimer(db, sessionId, { turnLeftMs: 12_000 });
    const clock = createChessClock([{ id: 1, name: 'Ana' }], 300);
    saveTimer(db, sessionId, { clock });

    expect(getTimer(db, sessionId)).toEqual({ settings, turnLeftMs: 12_000, clock });
    expect(getTimer(db, other).clock).toBeNull();

    saveTimer(db, sessionId, { clock: null, turnLeftMs: null });
    expect(getTimer(db, sessionId)).toEqual({ settings, turnLeftMs: null, clock: null });
  });
});
