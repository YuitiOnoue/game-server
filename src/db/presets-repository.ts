import { asc, eq, inArray } from 'drizzle-orm';

import { applySettingsToConfig, type MatchSettingsChange } from '../domain/match';
import {
  BUILT_IN_GAMES,
  type BuiltInGame,
  copyName,
  decodePresetShare,
  isFactoryLocalSecretPreset,
  MAX_PRESET_NAME,
  normalizePresetConfig,
  validatePresetName,
  type PresetConfig,
  type PresetNameError,
} from '../domain/preset';
import { isRestorableJson } from './backup';
import { setSetting } from './settings-repository';
import { appSettings, matches, presets } from './schema';
import type { AppDatabase as Database } from './types';

export type Preset = {
  id: number;
  name: string;
  config: PresetConfig;
  /** Escondido da escolha ao começar uma partida (RF-10.8). */
  hidden: boolean;
  /** LOC-09.2: o exemplo intacto usa o padrão de votação de cada modo. */
  factoryLocalSecret?: true;
};

function toPreset(row: {
  id: number;
  name: string;
  config: PresetConfig;
  hidden: boolean;
}): Preset {
  return {
    id: row.id,
    name: row.name,
    config: normalizePresetConfig(row.config),
    hidden: row.hidden,
    ...(isFactoryLocalSecretPreset(row) ? { factoryLocalSecret: true as const } : {}),
  };
}

/** Presets salvos, na ordem em que foram criados (RF-10.3). */
export function presetsQuery(db: Database) {
  return db.select().from(presets).orderBy(asc(presets.id));
}

export function listPresets(db: Database): Preset[] {
  return presetsQuery(db).all().map(toPreset);
}

export function getPreset(db: Database, id: number): Preset | null {
  const row = db.select().from(presets).where(eq(presets.id, id)).get();
  return row ? toPreset(row) : null;
}

export type PresetResult = { ok: true; id: number } | { ok: false; error: PresetNameError };

const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, MAX_PRESET_NAME);

/** Cria um preset (RF-10.1). O nome é obrigatório e único. */
export function createPreset(db: Database, name: string, config: PresetConfig): PresetResult {
  return db.transaction((tx) => {
    const error = validatePresetName(name, presetsQuery(tx).all());
    if (error) return { ok: false, error } as const;
    const id = tx
      .insert(presets)
      .values({ name: cleanName(name), config: normalizePresetConfig(config) })
      .returning({ id: presets.id })
      .get().id;
    return { ok: true, id } as const;
  });
}

/** Salva as mudanças de um preset (RF-10.3). */
export function updatePreset(
  db: Database,
  id: number,
  name: string,
  config: PresetConfig,
): PresetResult {
  return db.transaction((tx) => {
    const error = validatePresetName(name, presetsQuery(tx).all(), id);
    if (error) return { ok: false, error } as const;
    tx.update(presets)
      .set({ name: cleanName(name), config: normalizePresetConfig(config) })
      .where(eq(presets.id, id))
      .run();
    return { ok: true, id } as const;
  });
}

// RF-10.8: cada jogo pronto é independente dos presets, inclusive de Local secreto.
export function hiddenGames(db: Database): Set<BuiltInGame> {
  // Uma consulta para todos: a tela de escolher o jogo a faz ao abrir.
  const keys = BUILT_IN_GAMES.map(({ value }) => 'hidden_game_' + value);
  const hidden = new Set(
    db
      .select()
      .from(appSettings)
      .where(inArray(appSettings.key, keys))
      .all()
      .filter(({ value }) => value === '1')
      .map(({ key }) => key),
  );
  return new Set(
    BUILT_IN_GAMES.map(({ value }) => value).filter((value) => hidden.has('hidden_game_' + value)),
  );
}

export function setGameHidden(db: Database, game: BuiltInGame, hidden: boolean) {
  setSetting(db, 'hidden_game_' + game, hidden ? '1' : '0');
}

/** Mostra ou esconde o preset na escolha da Partida offline (RF-10.8). */
export function setPresetHidden(db: Database, id: number, hidden: boolean): void {
  db.update(presets).set({ hidden }).where(eq(presets.id, id)).run();
}

/** Duplica um preset com o nome "Truco (2)" (RF-10.3). Retorna o id da cópia. */
export function duplicatePreset(db: Database, id: number): number | null {
  return db.transaction((tx) => {
    const original = getPreset(tx, id);
    if (!original) return null;
    const names = presetsQuery(tx)
      .all()
      .map((p) => p.name);
    return tx
      .insert(presets)
      .values({ name: copyName(original.name, names), config: original.config })
      .returning({ id: presets.id })
      .get().id;
  });
}

/**
 * Lê o QR code de um preset (RF-10.7). `null` se não for um preset ou se a configuração estiver
 * fora do formato: gravada, ela quebraria o editor e a cópia de segurança (RF-15.9).
 */
export function readPresetShare(text: string): { name: string; config: PresetConfig } | null {
  const preset = decodePresetShare(text);
  return preset && isRestorableJson('presets', 'config', preset.config) ? preset : null;
}

/**
 * Importa um preset lido por QR code (RF-10.7). Com nome já existente, vira uma
 * cópia ("Truco (2)"). Retorna o id e o nome final.
 */
export function importPreset(
  db: Database,
  name: string,
  config: PresetConfig,
): { id: number; name: string } {
  return db.transaction((tx) => {
    const finalName = copyName(
      cleanName(name),
      presetsQuery(tx)
        .all()
        .map((p) => p.name),
    );
    const id = tx
      .insert(presets)
      .values({ name: finalName, config: normalizePresetConfig(config) })
      .returning({ id: presets.id })
      .get().id;
    return { id, name: finalName };
  });
}

/** Exclui um preset (RF-10.3). As partidas que vieram dele deixam de apontar para ele. */
export function deletePreset(db: Database, id: number): void {
  db.transaction((tx) => {
    tx.update(matches).set({ presetId: null }).where(eq(matches.presetId, id)).run();
    tx.delete(presets).where(eq(presets.id, id)).run();
  });
}

/** "Salvar também no preset" (RF-10.5): aplica ao preset a mudança feita na partida. */
export function applySettingsToPreset(db: Database, id: number, change: MatchSettingsChange): void {
  db.transaction((tx) => {
    const preset = getPreset(tx, id);
    if (!preset) return;
    const match = applySettingsToConfig(preset.config.match, change);
    tx.update(presets)
      .set({ config: { ...preset.config, match } })
      .where(eq(presets.id, id))
      .run();
  });
}
