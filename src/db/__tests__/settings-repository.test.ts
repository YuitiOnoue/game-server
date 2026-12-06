/**
 * @jest-environment node
 */
import { createSession } from '../sessions-repository';
import {
  getSetting,
  hasAnySession,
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
