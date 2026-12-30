/**
 * @jest-environment node
 */
import { sql } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  FREE_MATCH_CONFIG,
  EXAMPLE_PRESETS,
  DEFAULT_PRESET_CONFIG,
  PRESET_QR_PREFIX,
  defaultImpostorPresetConfig,
  impostorPresetForMode,
  encodePresetShare,
  normalizePresetConfig,
  IMPOSTOR,
  FODINHA,
  QUEM_SOU_EU,
} from '../../domain/preset';
import {
  applyMatchAction,
  changeMatchSettings,
  matchByIdQuery,
  startMatch,
} from '../matches-repository';
import {
  createPreset,
  deletePreset,
  duplicatePreset,
  getPreset,
  importPreset,
  readPresetShare,
  listPresets,
  setGameHidden,
  hiddenGames,
  setPresetHidden,
  updatePreset,
} from '../presets-repository';
import { sessionRankingEntries } from '../ranking-repository';
import { registerExternalResult } from '../external-results-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { lastDrawQuery, saveDraw } from '../teams-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;

beforeEach(() => {
  db = createTestDatabase();
});

describe('presets (RF-10)', () => {
  it('o banco novo já vem com os presets de exemplo (RF-10.6)', () => {
    expect(listPresets(db).map(({ name, config, hidden }) => ({ name, config, hidden }))).toEqual(
      EXAMPLE_PRESETS.map(({ name, config, hidden }) => ({
        name,
        config,
        hidden: hidden ?? false,
      })),
    );
  });

  it('esconde e mostra um preset na Nova partida (RF-10.8)', () => {
    const truco = listPresets(db).find((p) => p.name === 'Truco')!;
    setPresetHidden(db, truco.id, true);
    expect(getPreset(db, truco.id)?.hidden).toBe(true);
    // A cópia nasce visível.
    expect(getPreset(db, duplicatePreset(db, truco.id)!)?.hidden).toBe(false);
    setPresetHidden(db, truco.id, false);
    expect(getPreset(db, truco.id)?.hidden).toBe(false);
  });

  it('cria, edita, duplica e exclui (RF-10.3)', () => {
    const config = EXAMPLE_PRESETS[0].config;
    const created = createPreset(db, '  Buraco  ', config);
    if (!created.ok) throw new Error(created.error);
    expect(getPreset(db, created.id)?.name).toBe('Buraco');

    expect(createPreset(db, 'buraco', config)).toEqual({ ok: false, error: 'duplicate' });
    expect(updatePreset(db, created.id, 'Truco', config)).toEqual({
      ok: false,
      error: 'duplicate',
    });
    expect(updatePreset(db, created.id, 'Buraco mole', config)).toEqual({
      ok: true,
      id: created.id,
    });

    const copy = duplicatePreset(db, created.id)!;
    expect(getPreset(db, copy)?.name).toBe('Buraco mole (2)');

    deletePreset(db, created.id);
    expect(getPreset(db, created.id)).toBeNull();
  });

  it('"Salvar também no preset" muda o preset de onde a partida veio (RF-10.5)', () => {
    const sessionId = createSession(db, 'Domingo', ['Ana', 'Bruno']);
    const ids = sessionPlayersQuery(db, sessionId)
      .all()
      .map((p) => p.id);
    const copas = listPresets(db).find((p) => p.name === 'Copas')!;
    const matchId = startMatch(
      db,
      sessionId,
      { config: copas.config.match, players: ids, teams: [] },
      { gameName: 'Copas', presetId: copas.id },
    );

    changeMatchSettings(db, matchId, { end: { type: 'score', target: 50 } });
    expect(getPreset(db, copas.id)?.config.match.scoring.win.end).toEqual({
      type: 'score',
      target: 100,
    });

    const timer = {
      seconds: 45,
      onExpire: 'alert' as const,
      alert: { vibrate: true, sound: false },
    };
    changeMatchSettings(db, matchId, { timer, adjustOnClose: true }, true);
    expect(getPreset(db, copas.id)?.config.match.adjustOnClose).toBe(true);
    expect(matchByIdQuery(db, matchId).get()?.state.config.adjustOnClose).toBe(true);
    changeMatchSettings(db, matchId, { adjustOnClose: false });
    expect(matchByIdQuery(db, matchId).get()?.state.config.adjustOnClose).toBe(false);
    expect(getPreset(db, copas.id)?.config.match.adjustOnClose).toBe(true);
    expect(getPreset(db, copas.id)?.config.match.timer).toEqual(timer);
    expect(matchByIdQuery(db, matchId).get()?.state.config.scoring.win.end).toEqual({
      type: 'score',
      target: 50,
    });

    // Excluir o preset não apaga a partida.
    deletePreset(db, copas.id);
    expect(matchByIdQuery(db, matchId).get()?.presetId).toBeNull();
  });
});

describe('importar por QR code (RF-10.7)', () => {
  it('cria uma cópia quando o nome já existe', () => {
    const config = EXAMPLE_PRESETS[0].config;
    expect(importPreset(db, 'Truco', config).name).toBe('Truco (2)');
    const imported = importPreset(db, 'Buraco', config);
    expect(imported.name).toBe('Buraco');
    expect(getPreset(db, imported.id)?.config).toEqual(config);
  });

  it('lê todo preset que o app compartilha', () => {
    const configs = [
      ...EXAMPLE_PRESETS.map((p) => p.config),
      defaultImpostorPresetConfig(),
      normalizePresetConfig({ fodinha: { initialLives: 3, mode: 'manual' } }),
    ];
    for (const config of configs) {
      expect(readPresetShare(encodePresetShare('Jogo', config))?.name).toBe('Jogo');
    }
  });

  it('recusa configuração fora do formato, que estragaria a cópia de segurança (RF-15.9)', () => {
    let fundo: unknown = 1;
    for (let i = 0; i < 40; i++) fundo = [fundo];
    for (const match of [
      { turnUnit: 42 },
      { scoring: { win: null } },
      { scoring: { win: { winner: 'highest', end: null } } },
      { timer: 'x' },
      { extra: fundo },
    ]) {
      const text = PRESET_QR_PREFIX + JSON.stringify({ n: 'Jogo', c: { match } });
      expect(readPresetShare(text)).toBeNull();
    }
    expect(readPresetShare('https://exemplo.com')).toBeNull();
  });
});

describe('ranking da sessão (RF-02.3)', () => {
  it('junta partidas do app (com nome do jogo) e resultados fora do app', () => {
    const sessionId = createSession(db, 'Domingo', ['Ana', 'Bruno', 'Carla', 'Duda']);
    const ids = sessionPlayersQuery(db, sessionId)
      .all()
      .map((p) => p.id);
    const matchId = startMatch(
      db,
      sessionId,
      { config: FREE_MATCH_CONFIG, players: ids, teams: [] },
      { gameName: ' Truco ' },
    );
    applyMatchAction(db, matchId, { type: 'addPoints', key: `p:${ids[0]}`, delta: 3 });
    applyMatchAction(db, matchId, { type: 'finish' });
    saveDraw(db, sessionId, 'random', [
      [ids[0], ids[1]],
      [ids[2], ids[3]],
    ]);
    registerExternalResult(db, sessionId, { gameName: 'Vôlei', winnerTeam: 1 });

    const entries = sessionRankingEntries(db, sessionId);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ kind: 'match', gameName: 'Truco' });
    expect(entries[1]).toMatchObject({
      kind: 'external',
      result: { gameName: 'Vôlei', winnerTeam: 1 },
    });
  });

  it('guarda o jogo e a força dos times no sorteio ranqueado', () => {
    const sessionId = createSession(db, 'Domingo', ['Ana', 'Bruno']);
    const ids = sessionPlayersQuery(db, sessionId)
      .all()
      .map((p) => p.id);
    saveDraw(db, sessionId, 'ranked', [[ids[0]], [ids[1]]], {
      game: 'Truco',
      teamStrengths: [60, 40],
    });
    expect(lastDrawQuery(db, sessionId).get()).toMatchObject({
      mode: 'ranked',
      rankedGame: 'Truco',
      teamStrengths: [60, 40],
    });
  });
});

it('mantém visibilidade de cada jogo sem alterar os presets (RF-10.8)', () => {
  const presets = listPresets(db);
  expect([...hiddenGames(db)]).toEqual([]);
  setGameHidden(db, FODINHA, true);
  setGameHidden(db, IMPOSTOR, true);
  setGameHidden(db, QUEM_SOU_EU, true);
  expect(hiddenGames(db)).toEqual(new Set([IMPOSTOR, FODINHA, QUEM_SOU_EU]));
  setGameHidden(db, QUEM_SOU_EU, false);
  expect(hiddenGames(db)).toEqual(new Set([IMPOSTOR, FODINHA]));
  expect(listPresets(db)).toEqual(presets);
});
it('preserva configuração e visibilidade da Fodinha ao editar, duplicar e importar (RF-10.12)', () => {
  const config = {
    ...DEFAULT_PRESET_CONFIG,
    fodinha: { initialLives: 5, mode: 'automatic' as const },
  };
  const result = createPreset(db, 'Cartas', config);
  if (!result.ok) throw Error(result.error);
  setPresetHidden(db, result.id, true);
  const edited = { ...config, fodinha: { initialLives: 8, mode: 'manual' as const } };
  expect(updatePreset(db, result.id, 'Minha mesa', edited).ok).toBe(true);
  expect(getPreset(db, result.id)).toMatchObject({ config: edited, hidden: true });
  const copy = duplicatePreset(db, result.id)!;
  const imported = importPreset(db, 'Outra', edited);
  for (const id of [copy, imported.id])
    expect(getPreset(db, id)).toMatchObject({ config: edited, hidden: false });
});

it('a migração liga o RF-05.13 só nos exemplos Truco, Tranca e Copas sem edição (RF-10.6)', () => {
  const byName = (name: string) => listPresets(db).find((p) => p.name === name)!;
  // Volta os três ao exemplo de antes da migração, sem a opção.
  for (const name of ['Truco', 'Tranca', 'Copas']) {
    const { id, config } = byName(name);
    const { adjustOnClose: _, ...match } = config.match;
    expect(updatePreset(db, id, name, { ...config, match }).ok).toBe(true);
  }
  // Edições fora do placar também mantêm a configuração existente.
  const truco = byName('Truco');
  const order = { ...truco.config, order: 'shuffle' as const };
  expect(updatePreset(db, truco.id, truco.name, order).ok).toBe(true);
  const copas = byName('Copas');
  const weights = { ...copas.config, weights: { ...copas.config.weights, wins: 3 } };
  expect(updatePreset(db, copas.id, copas.name, weights).ok).toBe(true);
  const mimica = byName('Mímica').config;

  const migration = readFileSync(
    resolve(__dirname, '../../../drizzle/0028_presets_ajuste_fechar.sql'),
    'utf8',
  );
  db.run(sql.raw(migration));

  expect(byName('Truco').config).toEqual(order);
  expect(byName('Tranca').config.match.adjustOnClose).toBe(true);
  expect(byName('Copas').config).toEqual(weights);
  expect(byName('Mímica').config).toEqual(mimica);
});

it.each(['Truco', 'Tranca', 'Copas'])(
  'liga a opção de pontuação de %s numa instalação nova',
  (name) => {
    expect(listPresets(db).find((preset) => preset.name === name)?.config.match.adjustOnClose).toBe(
      true,
    );
  },
);

it('a migração liga o atalho Palavras só na Mímica sem edição (RF-10.6)', () => {
  const byName = (name: string) => listPresets(db).find((p) => p.name === name)!;
  const migration = readFileSync(
    resolve(__dirname, '../../../drizzle/0035_mimica_palavras.sql'),
    'utf8',
  );
  const { id, config } = byName('Mímica');
  // Instalação nova: as migrações já deixam o atalho ligado.
  expect(config.match.shortcuts).toEqual(['palavras']);

  // Preset editado (outra ordem) fica como está.
  const before = { ...config, match: { ...config.match, shortcuts: [] } };
  const edited = { ...before, order: 'shuffle' as const };
  expect(updatePreset(db, id, 'Mímica', edited).ok).toBe(true);
  db.run(sql.raw(migration));
  expect(byName('Mímica').config).toEqual(edited);

  // Como o exemplo de antes da migração: ganha o atalho.
  expect(updatePreset(db, id, 'Mímica', before).ok).toBe(true);
  const others = listPresets(db).filter((p) => p.id !== id);
  db.run(sql.raw(migration));
  expect(byName('Mímica').config).toEqual(config);
  expect(listPresets(db).filter((p) => p.id !== id)).toEqual(others);
});

describe('votação do Local secreto por modo (LOC-09.2)', () => {
  const local = () => listPresets(db).find((p) => p.name === 'Local secreto')!;

  it('reconhece o exemplo vindo das migrações e mantém a visibilidade independente', () => {
    const preset = local();
    expect(preset.factoryLocalSecret).toBe(true);
    expect(impostorPresetForMode(preset, 'offline')?.voting).toBe('open');
    expect(impostorPresetForMode(preset, 'online')?.voting).toBe('closed');
    setPresetHidden(db, preset.id, true);
    expect(local().factoryLocalSecret).toBe(true);
    expect(impostorPresetForMode(local(), 'online')?.voting).toBe('closed');
  });

  it('salvar explicitamente Aberta no online mantém a escolha nos dois modos', () => {
    const preset = local();
    expect(updatePreset(db, preset.id, preset.name, preset.config).ok).toBe(true);
    expect(local().factoryLocalSecret).toBeUndefined();
    expect(impostorPresetForMode(local(), 'online')?.voting).toBe('open');
    expect(impostorPresetForMode(local(), 'offline')?.voting).toBe('open');
  });

  it('preserva a votação fechada escolhida e os outros ajustes do preset', () => {
    const preset = local();
    const config = {
      ...preset.config,
      impostor: {
        ...preset.config.impostor!,
        voting: 'closed' as const,
        timer: { enabled: true, seconds: 600 },
      },
    };
    expect(updatePreset(db, preset.id, preset.name, config).ok).toBe(true);
    expect(local().config).toEqual(config);
    expect(impostorPresetForMode(local(), 'offline')?.voting).toBe('closed');
    expect(impostorPresetForMode(local(), 'online')?.voting).toBe('closed');
  });
});

it('RF-10.6: migração Fodinha 2 não sobrescreve preset existente', () => {
  const migration = readFileSync(resolve(__dirname, '../../../drizzle/0043_fodinha_2.sql'), 'utf8');
  const example = listPresets(db).find((p) => p.name === 'Fodinha 2')!;
  expect(example.hidden).toBe(true);
  deletePreset(db, example.id);
  const custom = createPreset(db, 'fodinha 2', EXAMPLE_PRESETS[0].config);
  if (!custom.ok) throw new Error(custom.error);
  const before = listPresets(db);
  db.run(sql.raw(migration));
  expect(listPresets(db)).toEqual(before);
  deletePreset(db, custom.id);
  db.run(sql.raw(migration));
  const inserted = listPresets(db).find((p) => p.name === 'Fodinha 2')!;
  expect(inserted).toMatchObject({ config: example.config, hidden: true });
  db.run(sql.raw(migration));
  expect(listPresets(db).filter((p) => p.name === 'Fodinha 2')).toEqual([inserted]);
});
