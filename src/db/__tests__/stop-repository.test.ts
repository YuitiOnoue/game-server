/**
 * @jest-environment node
 */
import { seededRandom } from '../../domain/random';
import { totals } from '../../domain/scoring';
import { DEFAULT_STOP_CONFIG, stopMoment } from '../../domain/stop';
import { isValidBackupJson } from '../backup-json';
import { loadHistory } from '../history-repository';
import { applyMatchAction, matchByIdQuery } from '../matches-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import {
  closeLetterRound,
  drawLetter,
  expireLetter,
  goToCategory,
  lastStopConfig,
  lastStopOneDevice,
  markAnswer,
  saveAnswers,
  saveLetterTime,
  startScoring,
  startStop,
  stopFromDevice,
  undoStop,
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

  it('tempo editado e som desligado passam na cópia de segurança (STP-01.3, STP-01.8)', () => {
    const mudada = { ...config, seconds: 90, sound: false };
    const antes = state(startStop(db, sessionId, ids, mudada)!);
    expect(lastStopConfig(db, sessionId)).toEqual(mudada);
    const valida = (mudar: object) =>
      isValidBackupJson('matches', 'state', {
        ...antes,
        stop: { ...antes.stop!, config: { ...mudada, ...mudar } },
      });
    expect(valida({})).toBe(true);
    expect(valida({ seconds: null, sound: undefined })).toBe(true);
    expect(valida({ seconds: 5 })).toBe(false);
    expect(valida({ sound: 'sim' })).toBe(false);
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

  it('rodada online: respostas, "Stop!" e desfazer passam pelo banco (STP-05)', () => {
    expect(lastStopOneDevice(db, sessionId)).toBe(true);
    const matchId = startStop(db, sessionId, ids, config)!;
    expect(lastStopOneDevice(db, sessionId)).toBe(false);
    drawLetter(db, matchId, seededRandom(1), { now: 0 });
    const { letter, endsAt } = state(matchId).stop!.round!;
    const moment = stopMoment(matchId, state(matchId));
    const valid = () => isValidBackupJson('matches', 'state', state(matchId));
    saveAnswers(db, matchId, moment, ids[0], [`${letter}a`, ''], false);
    saveAnswers(db, matchId, 'outra', ids[0], ['x', 'x'], false);
    expect(state(matchId).stop!.round!.answers).toEqual({ [ids[0]]: [`${letter}a`, ''] });
    expect(valid()).toBe(true);

    applyMatchAction(db, matchId, { type: 'finish' });
    undoStop(db, matchId, 1_000);
    expect(state(matchId).stop!.round!.endsAt).toBe(endsAt! + 1_000);
    expireLetter(db, matchId, moment, ids, 2_000);
    expect(state(matchId).stop!.round!.phase).toBe('writing');

    stopFromDevice(db, matchId, moment, ids[1], [`${letter}b`, `${letter}c`], ids);
    expect(state(matchId).stop!.round).toMatchObject({ pending: [ids[0]], stoppedBy: ids[1] });
    expect(valid()).toBe(true);
    saveAnswers(db, matchId, moment, ids[0], [`${letter}a`, ''], true);
    closeLetterRound(db, matchId);
    expect(totals(state(matchId).score)).toEqual({ [`p:${ids[0]}`]: 10, [`p:${ids[1]}`]: 20 });

    startStop(db, sessionId, ids, config, true);
    expect(lastStopOneDevice(db, sessionId)).toBe(true);
  });
});
