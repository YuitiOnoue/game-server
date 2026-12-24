/**
 * @jest-environment node
 */
import { seededRandom } from '../../domain/random';
import { totals } from '../../domain/scoring';
import { DEFAULT_STOP_CONFIG } from '../../domain/stop';
import { isValidBackupJson } from '../backup-json';
import { loadHistory } from '../history-repository';
import { applyMatchAction, matchByIdQuery } from '../matches-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import {
  closeLetterRound,
  drawLetter,
  goToCategory,
  lastStopConfig,
  markAnswer,
  saveLetterTime,
  startScoring,
  startStop,
} from '../stop-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;
let ids: number[];

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

const config = { ...DEFAULT_STOP_CONFIG, categories: ['Nome', 'Cor'], rounds: 1 };
const state = (matchId: number) => matchByIdQuery(db, matchId).get()!.state;

describe('Stop no banco (STP)', () => {
  it('uma partida por vez, e a configuração volta na próxima (STP-01.5)', () => {
    expect(lastStopConfig(db, sessionId)).toBeNull();
    const matchId = startStop(db, sessionId, ids, config)!;
    expect(startStop(db, sessionId, ids, config)).toBeNull();
    applyMatchAction(db, matchId, { type: 'finish', stopped: true });
    expect(lastStopConfig(db, sessionId)).toEqual(config);
    expect(startStop(db, sessionId, ids, config)).not.toBeNull();
  });

  it('sem número de rodadas, passa na cópia de segurança e volta na próxima (STP-01.7)', () => {
    const open = { ...config, rounds: null };
    const matchId = startStop(db, sessionId, ids, open)!;
    drawLetter(db, matchId, seededRandom(1));
    startScoring(db, matchId);
    closeLetterRound(db, matchId);
    expect(matchByIdQuery(db, matchId).get()!.status).toBe('playing');
    expect(isValidBackupJson('matches', 'state', state(matchId))).toBe(true);
    applyMatchAction(db, matchId, { type: 'finish' });
    expect(lastStopConfig(db, sessionId)).toEqual(open);
  });

  it('joga até o fim, entra no histórico e o estado passa na cópia de segurança', () => {
    const matchId = startStop(db, sessionId, ids, config)!;
    const valid = () => isValidBackupJson('matches', 'state', state(matchId));
    expect(valid()).toBe(true);
    drawLetter(db, matchId, seededRandom(1));
    saveLetterTime(db, matchId, state(matchId).stop!.round!.letter, 5000);
    expect(state(matchId).stop!.round!.leftMs).toBe(5000);
    expect(valid()).toBe(true);
    startScoring(db, matchId);
    markAnswer(db, matchId, 0, ids[1], 5);
    goToCategory(db, matchId, 1);
    expect(valid()).toBe(true);
    closeLetterRound(db, matchId);
    expect(totals(state(matchId).score)).toEqual({ [`p:${ids[0]}`]: 20, [`p:${ids[1]}`]: 15 });
    expect(matchByIdQuery(db, matchId).get()!.status).toBe('finished');
    expect(valid()).toBe(true);
    expect(loadHistory(db, sessionId)[0]).toMatchObject({ game: 'Stop', result: 'Ana venceu' });
  });
});
