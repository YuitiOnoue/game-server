/**
 * @jest-environment node
 */
import { createBackup, parseBackup, restoreBackup } from '../backup';
import {
  DEFAULT_FORBIDDEN_CONFIG,
  DEFAULT_MIME_CONFIG,
  needsGroupForbidden,
} from '../../domain/palavra-proibida';
import { parseBulkText } from '../../domain/dictionary';
import { DEFAULT_MATCH_CONFIG } from '../../domain/preset';
import { seededRandom } from '../../domain/random';
import { totals } from '../../domain/scoring';
import { isValidBackupJson } from '../backup-json';
import { addDictionaryWords, deleteDictionaryCategory } from '../dictionary-repository';
import { loadHistory } from '../history-repository';
import { applyMatchAction, matchByIdQuery, startMatch } from '../matches-repository';
import {
  addGroupWords,
  beginTurn,
  confirmTurn,
  correctWord,
  endTurn,
  lastForbiddenConfig,
  lastForbiddenOneDevice,
  markWord,
  pauseTurn,
  startForbidden,
} from '../palavra-proibida-repository';
import { dictionaryDraws } from '../schema';
import { createSession, removePlayer, sessionPlayersQuery } from '../sessions-repository';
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

  it('a opção antiga de tirar 1 ponto volta como número (PRO-01.4)', () => {
    started({ penalty: true });
    expect(lastForbiddenConfig(db, sessionId)?.penalty).toBe(1);
  });

  it('uma partida da Partida online volta online no "Jogar de novo" (RF-14.16)', () => {
    started();
    expect(lastForbiddenOneDevice(db, sessionId)).toBe(false);
  });

  it('guarda o modo da Partida offline para o "Jogar de novo" (RF-14.16)', () => {
    // Sem nenhuma partida antes, vale a offline, que não depende da sala.
    expect(lastForbiddenOneDevice(db, sessionId)).toBe(true);
    startForbidden(db, sessionId, {
      players: ids,
      teams: [ids.slice(0, 2), ids.slice(2)],
      config: DEFAULT_FORBIDDEN_CONFIG,
      oneDevice: true,
    });
    expect(lastForbiddenOneDevice(db, sessionId)).toBe(true);
    // A cópia de segurança também leva o modo (RF-15.9).
    const restored = createTestDatabase();
    restoreBackup(restored, parseBackup(JSON.stringify(createBackup(db, '0.0.0'))));
    expect(lastForbiddenOneDevice(restored, sessionId)).toBe(true);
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

  it('cada time só recebe as palavras escritas pelos outros (PRO-01.7)', () => {
    const [ana, bia, caio, duda] = ids;
    const words = [
      { playerId: ana, text: 'A1', forbidden: ['x'] },
      { playerId: bia, text: 'A2', forbidden: ['x'] },
      { playerId: caio, text: 'B1', forbidden: ['y'] },
      { playerId: duda, text: 'B2', forbidden: ['y'] },
    ];
    const config = { ...DEFAULT_FORBIDDEN_CONFIG, groupWords: 1 };
    const setup = { players: ids, teams: [[], [ana, bia], [caio, duda]], config };
    expect(startForbidden(db, sessionId, setup)).toEqual({ ok: false, error: 'words' });
    const result = startForbidden(db, sessionId, { ...setup, words });
    if (!result.ok) throw new Error(result.error);
    const { matchId } = result;
    const texts = () =>
      state(matchId)
        .proibida!.turn!.results.map((r) => r.text)
        .sort();
    const play = (expected: string[]) => {
      expect(beginTurn(db, matchId)).toBe(true);
      markWord(db, matchId, 'hit', 30_000);
      expect(isValidBackupJson('matches', 'state', state(matchId))).toBe(true);
      markWord(db, matchId, 'hit', 20_000);
      expect(state(matchId).proibida!.turn!.over).toBe(true);
      expect(texts()).toEqual(expected);
      confirmTurn(db, matchId);
    };
    play(['B1', 'B2']);
    play(['A1', 'A2']);

    // PRO-01.8: as que saíram não voltam; a vez só começa com palavras novas.
    expect(needsGroupForbidden(state(matchId))).toBe(true);
    expect(beginTurn(db, matchId)).toBe(false);
    addGroupWords(
      db,
      matchId,
      words.map((word) => ({ ...word, text: `${word.text} nova` })),
    );
    expect(needsGroupForbidden(state(matchId))).toBe(false);

    // Desfazer a vez anterior não perde as palavras novas.
    applyMatchAction(db, matchId, { type: 'undo' });
    expect(texts()).toEqual(['A1', 'A2']);
    confirmTurn(db, matchId);
    expect(needsGroupForbidden(state(matchId))).toBe(false);
    play(['B1 nova', 'B2 nova']);
    expect(lastForbiddenConfig(db, sessionId)).toMatchObject({ groupWords: 1 });
  });
});

describe('Mímica no banco (MIM)', () => {
  const mime = { ...DEFAULT_MIME_CONFIG, category: 'Teste' };

  it('sorteia também palavras sem proibidas e não leva as proibidas (MIM-01.2)', () => {
    const matchId = started(mime);
    beginTurn(db, matchId);
    markWord(db, matchId, 'hit', 1000);
    markWord(db, matchId, 'hit', 1000);
    const { results, word } = state(matchId).proibida!.turn!;
    expect([...results.map((r) => r.text), word.text]).toContain('Mar');
    expect(word.forbidden).toEqual([]);
    expect(isValidBackupJson('matches', 'state', state(matchId))).toBe(true);
  });

  it('com uma palavra por vez, o acerto não gasta a palavra seguinte (MIM-01.4)', () => {
    const matchId = started({ ...mime, mime: { oneWord: true, target: 3 } });
    beginTurn(db, matchId);
    markWord(db, matchId, 'hit', 1000);
    expect(state(matchId).proibida!.turn).toMatchObject({ over: true, endedByHit: true });
    expect(db.select().from(dictionaryDraws).all()).toHaveLength(1);
    expect(isValidBackupJson('matches', 'state', state(matchId))).toBe(true);
  });

  it('cada jogo guarda a própria configuração, e os dois podem andar juntos (MIM-01.6)', () => {
    started({ turnSeconds: 90 });
    const matchId = started({ ...mime, turnSeconds: 30 });
    expect(matchByIdQuery(db, matchId).get()!.gameName).toBe('Mímica');
    expect(lastForbiddenConfig(db, sessionId)).toMatchObject({ turnSeconds: 90 });
    expect(lastForbiddenConfig(db, sessionId, true)).toMatchObject({ turnSeconds: 30 });
  });

  it('não começa com uma partida do preset Mímica em andamento (MIM-04.2)', () => {
    startMatch(
      db,
      sessionId,
      { config: DEFAULT_MATCH_CONFIG, players: ids, teams: [] },
      { gameName: 'mimica' },
    );
    expect(start(mime)).toEqual({ ok: false, error: 'alreadyPlaying' });
  });
});

describe('Palavra proibida sem times no banco (PRO-07)', () => {
  const solo = { ...DEFAULT_FORBIDDEN_CONFIG, category: 'Teste', rounds: 1, solo: true };

  it('joga sem sorteio de times, com o resultado por jogador no histórico', () => {
    const [ana, bia, caio] = ids;
    const setup = { players: ids.slice(0, 3), teams: [], config: solo };
    expect(startForbidden(db, sessionId, { ...setup, players: [ana, bia] })).toEqual({
      ok: false,
      error: 'players',
    });
    // Pela Partida offline, o jogo continua pedindo times.
    expect(startForbidden(db, sessionId, { ...setup, oneDevice: true })).toEqual({
      ok: false,
      error: 'teams',
    });
    const result = startForbidden(db, sessionId, setup);
    if (!result.ok) throw new Error(result.error);
    const { matchId } = result;
    const valid = () => isValidBackupJson('matches', 'state', state(matchId));
    beginTurn(db, matchId);
    const before = db.select().from(dictionaryDraws).all().length;
    // Sem dizer quem acertou, nada muda, e nenhuma palavra é gasta.
    markWord(db, matchId, 'hit', 1000);
    expect(db.select().from(dictionaryDraws).all()).toHaveLength(before);
    markWord(db, matchId, 'hit', 1000, Math.random, caio);
    expect(valid()).toBe(true);
    endTurn(db, matchId);
    correctWord(db, matchId, 1, 'hit', caio);
    confirmTurn(db, matchId);
    expect(totals(state(matchId).score)).toEqual({
      [`p:${ana}`]: 2,
      [`p:${bia}`]: 0,
      [`p:${caio}`]: 2,
    });
    beginTurn(db, matchId);
    endTurn(db, matchId);
    confirmTurn(db, matchId);
    // PRO-07.6: Caio, o último da rodada, sai antes de descrever, e a partida acaba.
    removePlayer(db, sessionId, caio);
    expect(matchByIdQuery(db, matchId).get()!.status).toBe('finished');
    expect(valid()).toBe(true);
    expect(loadHistory(db, sessionId)[0]).toMatchObject({ game: 'Palavra proibida' });
    expect(lastForbiddenConfig(db, sessionId)).toMatchObject({ solo: true });
  });

  it('a Mímica também joga sem times, por pontos e com uma palavra por vez (MIM-06)', () => {
    const [ana, bia, caio] = ids;
    const result = startForbidden(db, sessionId, {
      players: [ana, bia, caio],
      teams: [],
      config: { ...solo, mime: { oneWord: true, target: 1 } },
    });
    if (!result.ok) throw new Error(result.error);
    const { matchId } = result;
    beginTurn(db, matchId);
    markWord(db, matchId, 'hit', 1000, Math.random, bia);
    expect(isValidBackupJson('matches', 'state', state(matchId))).toBe(true);
    confirmTurn(db, matchId);
    // A meta já foi atingida, mas todos jogam o mesmo número de vezes.
    for (let i = 0; i < 2; i++) {
      expect(matchByIdQuery(db, matchId).get()!.status).toBe('playing');
      beginTurn(db, matchId);
      endTurn(db, matchId);
      confirmTurn(db, matchId);
    }
    expect(matchByIdQuery(db, matchId).get()!.status).toBe('finished');
    expect(loadHistory(db, sessionId)[0]).toMatchObject({ game: 'Mímica' });
    expect(lastForbiddenConfig(db, sessionId, true)).toMatchObject({ solo: true });
  });

  it('guarda quem escreveu cada palavra do grupo (PRO-07.5)', () => {
    const words = ids.map((playerId, i) => ({ playerId, text: `P${i}`, forbidden: ['x'] }));
    const config = { ...solo, groupWords: 1 };
    const result = startForbidden(db, sessionId, { players: ids, teams: [], config, words });
    if (!result.ok) throw new Error(result.error);
    expect(state(result.matchId).proibida!.bank!.map((word) => word.author)).toEqual(ids);
    expect(isValidBackupJson('matches', 'state', state(result.matchId))).toBe(true);
  });
});
