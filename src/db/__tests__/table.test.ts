/** @jest-environment node */
import { cardExample } from '../../domain/table';
import { DEFAULT_PRESET_CONFIG, encodePresetShare } from '../../domain/preset';
import { createBackup, parseBackup, restoreBackup } from '../backup';
import { applyMatchAction, matchByIdQuery, startMatch } from '../matches-repository';
import { duplicatePreset, getPreset, importPreset, readPresetShare } from '../presets-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';

it('RF-21 · restaura um preset, a rodada e o desfazer no SQLite', () => {
  const db = createTestDatabase();
  const sid = createSession(db, 'Cartas', ['Ana', 'Bia']);
  const players = sessionPlayersQuery(db, sid)
    .all()
    .map((p) => p.id);
  const config = {
    ...DEFAULT_PRESET_CONFIG,
    match: { ...DEFAULT_PRESET_CONFIG.match, turnUnit: 'none' as const, table: cardExample },
  };
  const shared = readPresetShare(encodePresetShare('Cartas', config))!;
  const preset = importPreset(db, shared.name, shared.config);
  const id = startMatch(
    db,
    sid,
    { players, teams: [], config: shared.config.match },
    { gameName: preset.name, presetId: preset.id },
  );
  const key = 'p:' + players[0];
  applyMatchAction(db, id, { type: 'counter', key, id: 'c2', direction: 1 });
  const state = applyMatchAction(db, id, {
    type: 'closeRound',
    inputs: { c3: { [key]: 3, ['p:' + players[1]]: 0 } },
  });
  const copy = createTestDatabase();
  const json = JSON.stringify(createBackup(db, null));
  restoreBackup(copy, parseBackup(json));
  expect(getPreset(copy, preset.id)?.config.match.table).toEqual(cardExample);
  expect(matchByIdQuery(copy, id).get()?.state).toEqual(state);
  expect(applyMatchAction(copy, id, { type: 'undo' }).table?.values.c2[key]).toBe(1);
  expect(() => parseBackup(json.replace('"target":"c1"', '"target":"c9"'))).toThrow();
  expect(() =>
    parseBackup(JSON.stringify({ ...createBackup(createTestDatabase(), null), formato: 1 })),
  ).not.toThrow();
});

it('RF-21 · duplicar um preset não copia valores entre sessões', () => {
  const db = createTestDatabase();
  const name = 'Moedas';
  const config = {
    ...DEFAULT_PRESET_CONFIG,
    match: { ...DEFAULT_PRESET_CONFIG.match, table: cardExample, turnUnit: 'none' as const },
  };
  const preset = importPreset(db, name, config);
  const other = duplicatePreset(db, preset.id)!;
  for (const id of [preset.id, other]) {
    const session = createSession(db, 'Mesa ' + id, ['Ana', 'Bia']);
    const players = sessionPlayersQuery(db, session)
      .all()
      .map((p) => p.id);
    const stored = getPreset(db, id)!;
    const match = startMatch(
      db,
      session,
      { players, teams: [], config: stored.config.match },
      { gameName: stored.name, presetId: id },
    );
    const key = 'p:' + players[0];
    expect(matchByIdQuery(db, match).get()?.state.table?.values.c1).toEqual({
      [key]: 5,
      ['p:' + players[1]]: 5,
    });
    applyMatchAction(db, match, { type: 'counter', id: 'c1', key, direction: -1 });
  }
});
