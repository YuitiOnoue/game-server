/** @jest-environment node */
import { cardExample } from '../../domain/table';
import { DEFAULT_PRESET_CONFIG, encodePresetShare } from '../../domain/preset';
import { createBackup, parseBackup } from '../backup';
import { changeMatchSettings, startMatch } from '../matches-repository';
import { createPreset, getPreset, readPresetShare, updatePreset } from '../presets-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';

it('RF-21 · salvar ajustes de uma partida antiga preserva QR e backup de um preset sem placar', () => {
  const db = createTestDatabase();
  const sessionId = createSession(db, 'Cartas', ['Ana', 'Bia']);
  const players = sessionPlayersQuery(db, sessionId)
    .all()
    .map(({ id }) => id);
  const match = DEFAULT_PRESET_CONFIG.match;
  const original = {
    ...DEFAULT_PRESET_CONFIG,
    match: {
      ...match,
      scoring: {
        ...match.scoring,
        win: { winner: 'highest' as const, end: { type: 'score' as const, target: 10 } },
      },
    },
  };
  const created = createPreset(db, 'Cartas', original);
  if (!created.ok) throw new Error(created.error);
  const matchId = startMatch(
    db,
    sessionId,
    { config: original.match, players, teams: [] },
    { presetId: created.id },
  );
  const updated = {
    ...DEFAULT_PRESET_CONFIG,
    match: { ...match, turnUnit: 'none' as const, table: cardExample },
  };
  expect(updatePreset(db, created.id, 'Cartas', updated).ok).toBe(true);

  const game = changeMatchSettings(
    db,
    matchId,
    { end: { type: 'score', target: 12 }, adjustOnClose: true },
    true,
  );
  expect(game.config.scoring.win.end).toEqual({ type: 'score', target: 12 });
  const preset = getPreset(db, created.id)!;
  expect(preset.config.match.scoring.win.end).toEqual({ type: 'manual' });
  expect(preset.config.match.adjustOnClose).toBeFalsy();
  expect(readPresetShare(encodePresetShare(preset.name, preset.config))).not.toBeNull();
  expect(() => parseBackup(JSON.stringify(createBackup(db, null)))).not.toThrow();
});
