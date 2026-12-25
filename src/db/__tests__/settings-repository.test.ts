/**
 * @jest-environment node
 */
import { createSession } from '../sessions-repository';
import {
  BUZZER_ALERT_KEYS,
  getBuzzerAlert,
  getOnlineBuzzerAlert,
  getSetting,
  hasAnySession,
  setBuzzerAlert,
  setOnlineBuzzerAlert,
  setSetting,
  WHATS_NEW_SEEN_VERSION,
} from '../settings-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;

beforeEach(() => {
  db = createTestDatabase();
});

describe('preferências do app (RNF-10)', () => {
  it('começa sem valor e grava por cima', () => {
    expect(getSetting(db, WHATS_NEW_SEEN_VERSION)).toBeNull();
    setSetting(db, WHATS_NEW_SEEN_VERSION, '0.11.0');
    setSetting(db, WHATS_NEW_SEEN_VERSION, '0.12.0');
    expect(getSetting(db, WHATS_NEW_SEEN_VERSION)).toBe('0.12.0');
  });

  it('sabe se o app já teve alguma sessão', () => {
    expect(hasAnySession(db)).toBe(false);
    createSession(db, 'Noite', ['Ana']);
    expect(hasAnySession(db)).toBe(true);
  });
});

describe('som e vibração da Campainha (RF-17.1)', () => {
  it('começa com os dois ligados', () => {
    expect(getBuzzerAlert(db)).toEqual({ sound: true, vibrate: true });
  });

  it('grava cada opção sem mexer na outra', () => {
    setBuzzerAlert(db, 'sound', false);
    expect(getBuzzerAlert(db)).toEqual({ sound: false, vibrate: true });
    setBuzzerAlert(db, 'vibrate', false);
    expect(getBuzzerAlert(db)).toEqual({ sound: false, vibrate: false });
    setBuzzerAlert(db, 'sound', true);
    expect(getBuzzerAlert(db)).toEqual({ sound: true, vibrate: false });
  });

  it('conta valor desconhecido como ligado', () => {
    setSetting(db, BUZZER_ALERT_KEYS.sound, 'talvez');
    setSetting(db, BUZZER_ALERT_KEYS.vibrate, '');
    expect(getBuzzerAlert(db)).toEqual({ sound: true, vibrate: true });
  });
});

describe('som e vibração da Campainha online (RF-19.7)', () => {
  it('começa sem som, mesmo com o da offline ligado', () => {
    setBuzzerAlert(db, 'sound', true);
    expect(getOnlineBuzzerAlert(db)).toEqual({ sound: false, vibrate: true });
  });

  it('guarda o som à parte e divide a vibração com a offline', () => {
    setOnlineBuzzerAlert(db, 'sound', true);
    setBuzzerAlert(db, 'sound', false);
    expect(getOnlineBuzzerAlert(db)).toEqual({ sound: true, vibrate: true });
    setOnlineBuzzerAlert(db, 'vibrate', false);
    expect(getOnlineBuzzerAlert(db)).toEqual({ sound: true, vibrate: false });
    expect(getBuzzerAlert(db)).toEqual({ sound: false, vibrate: false });
  });
});
