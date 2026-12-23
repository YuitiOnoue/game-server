/**
 * @jest-environment node
 */
import { DEFAULT_FORBIDDEN_CONFIG } from '../../domain/palavra-proibida';
import { parseBulkText } from '../../domain/dictionary';
import { seededRandom } from '../../domain/random';
import { totals } from '../../domain/scoring';
import { isValidBackupJson } from '../backup-json';
import { addDictionaryWords, deleteDictionaryCategory } from '../dictionary-repository';
import { loadHistory } from '../history-repository';
import { applyMatchAction, matchByIdQuery } from '../matches-repository';
import {
  beginTurn,
  confirmTurn,
  correctWord,
  endTurn,
  lastForbiddenConfig,
  markWord,
  pauseTurn,
  startForbidden,
} from '../palavra-proibida-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;
let ids: number[];

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia', 'Caio', 'Duda']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
  addDictionaryWords(db, parseBulkText('Sol ; ; quente\nLua ; ; noite\nMar', 'Teste'));
});

const start = (config = {}) =>
  startForbidden(db, sessionId, {
    players: ids,
    teams: [ids.slice(0, 2), ids.slice(2)],
    config: { ...DEFAULT_FORBIDDEN_CONFIG, category: 'Teste', rounds: 1, ...config },
  });
const started = (config = {}) => {
  const result = start(config);
  if (!result.ok) throw new Error(result.error);
  return result.matchId;
};
const state = (matchId: number) => matchByIdQuery(db, matchId).get()!.state;

describe('Palavra proibida no banco (PRO)', () => {
  it('sorteia só palavras com proibidas, sem repetir até acabarem (PRO-01.2, RF-08.3)', () => {
    const matchId = started();
    const random = seededRandom(1);
    beginTurn(db, matchId, random);
    markWord(db, matchId, 'hit', 1000, random);
    const { results, word } = state(matchId).proibida!.turn!;
    expect([results[0].text, word.text].sort()).toEqual(['Lua', 'Sol']);
    // Acabaram as duas: o ciclo recomeça, e "Mar" (sem proibidas) nunca sai.
    for (let i = 0; i < 6; i++) markWord(db, matchId, 'skipped', 1000, random);
    expect(state(matchId).proibida!.turn!.results.map((r) => r.text)).not.toContain('Mar');
  });

  it('não começa sem palavras com proibidas, sem times ou com outra em andamento (PRO-01)', () => {
    expect(start({ category: 'Vazia' })).toEqual({ ok: false, error: 'words' });
    expect(
      startForbidden(db, sessionId, {
        players: ids,
        teams: [ids],
        config: DEFAULT_FORBIDDEN_CONFIG,
      }),
    ).toEqual({ ok: false, error: 'teams' });
    started();
    expect(start()).toEqual({ ok: false, error: 'alreadyPlaying' });
  });

  it('a configuração da última partida volta na próxima (PRO-01.6)', () => {
    expect(lastForbiddenConfig(db, sessionId)).toBeNull();
    started({ turnSeconds: 90 });
    expect(lastForbiddenConfig(db, sessionId)).toMatchObject({
      category: 'Teste',
      turnSeconds: 90,
    });
  });

  it('categoria apagada no meio da partida passa a sortear de todas (PRO-01.2)', () => {
    const matchId = started();
    deleteDictionaryCategory(db, 'Teste');
    expect(beginTurn(db, matchId)).toBe(true);
    expect(state(matchId).proibida!.turn!.word.forbidden.length).toBeGreaterThan(0);
  });

  it('joga até o fim, entra no histórico e o estado passa na cópia de segurança', () => {
    const matchId = started();
    const valid = () => isValidBackupJson('matches', 'state', state(matchId));
    expect(valid()).toBe(true);
    beginTurn(db, matchId);
    markWord(db, matchId, 'hit', 30_000);
    pauseTurn(db, matchId, 20_000);
    expect(state(matchId).proibida!.turn!.leftMs).toBe(20_000);
    expect(valid()).toBe(true);
    endTurn(db, matchId);
    correctWord(db, matchId, 1, 'hit');
    confirmTurn(db, matchId);
    expect(totals(state(matchId).score)).toEqual({ 't:0': 2, 't:1': 0 });

    beginTurn(db, matchId);
    endTurn(db, matchId);
    confirmTurn(db, matchId);
    expect(matchByIdQuery(db, matchId).get()!.status).toBe('finished');
    expect(valid()).toBe(true);
    const [entry] = loadHistory(db, sessionId);
    expect(entry).toMatchObject({ game: 'Palavra proibida', result: 'Time 1 venceu' });

    // Desfazer o fim reabre na conferência (PRO-05.2).
    applyMatchAction(db, matchId, { type: 'undo' });
    expect(state(matchId).proibida!.turn!.over).toBe(true);
  });
});
