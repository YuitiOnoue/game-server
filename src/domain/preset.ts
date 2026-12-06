/**
 * Presets / jogos configurados (docs/requisitos/funcionalidades/presets.md, RF-10):
 * configuração da partida, atalhos de utilitários e pesos do ranking, salvos com o
 * nome do jogo. TypeScript puro: sem dependência de React Native ou do banco.
 */

import type { MatchConfig } from './match';
import { DEFAULT_WEIGHTS, gameKey, normalizeWeights, type RankingWeights } from './ranking';
import { DEFAULT_SCORING } from './scoring';
import { ORDER_VIEWS } from './turns';

/** Utilitários que podem aparecer como atalho na tela da partida (RF-10.1). */
export type UtilityShortcut = 'dados' | 'roleta' | 'contadores' | 'dedos' | 'timer' | 'palavras';

export const UTILITY_SHORTCUTS: { value: UtilityShortcut; label: string }[] = [
  { value: 'dados', label: 'Dados e moeda' },
  { value: 'roleta', label: 'Roleta' },
  { value: 'timer', label: 'Timer' },
  { value: 'contadores', label: 'Contadores' },
  { value: 'dedos', label: 'Dedos na tela' },
  { value: 'palavras', label: 'Palavras' },
];

/** Ordem inicial dos turnos (RF-03.4). */
export type StartOrder = 'list' | 'shuffle';

export type PresetConfig = {
  match: MatchConfig;
  order: StartOrder;
  weights: RankingWeights;
};

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  turnUnit: 'player',
  rules: { reverse: false, skip: false, eliminate: false },
  scoring: DEFAULT_SCORING,
};

/**
 * Partida avulsa (RF-10.4): ponto de partida da "Nova partida" sem preset. Por jogador,
 * fim manual e atalho para dados e moeda.
 */
export const AVULSA_MATCH_CONFIG: MatchConfig = {
  ...DEFAULT_MATCH_CONFIG,
  shortcuts: ['dados'],
};

export const DEFAULT_PRESET_CONFIG: PresetConfig = {
  match: DEFAULT_MATCH_CONFIG,
  order: 'list',
  weights: DEFAULT_WEIGHTS,
};

export const MAX_PRESET_NAME = 40;

/**
 * Completa uma configuração salva com os valores padrão. Protege presets salvos
 * (ou importados) com uma versão antiga do formato.
 */
export function normalizePresetConfig(
  config: Partial<PresetConfig> | null | undefined,
): PresetConfig {
  const { orderView, ...match }: Partial<MatchConfig> = config?.match ?? {};
  return {
    match: {
      ...DEFAULT_MATCH_CONFIG,
      ...match,
      // Modo de exibição da ordem desconhecido volta ao padrão (RF-03.9).
      ...(orderView && ORDER_VIEWS.includes(orderView) ? { orderView } : {}),
      rules: { ...DEFAULT_MATCH_CONFIG.rules, ...match.rules },
      scoring: { ...DEFAULT_SCORING, ...match.scoring },
      shortcuts: (match.shortcuts ?? []).filter((s) =>
        UTILITY_SHORTCUTS.some((u) => u.value === s),
      ),
    },
    order: config?.order === 'shuffle' ? 'shuffle' : 'list',
    weights: normalizeWeights(config?.weights),
  };
}

export type PresetNameError = 'empty' | 'duplicate';

export const presetNameErrorMessage: Record<PresetNameError, string> = {
  empty: 'Dê um nome ao jogo.',
  duplicate: 'Já existe um preset com esse nome.',
};

/** Valida o nome do preset: obrigatório e único, sem contar maiúsculas e acentos. */
export function validatePresetName(
  name: string,
  existing: readonly { id: number; name: string }[],
  selfId?: number,
): PresetNameError | null {
  const key = gameKey(name);
  if (key === '') return 'empty';
  if (existing.some((p) => p.id !== selfId && gameKey(p.name) === key)) return 'duplicate';
  return null;
}

/**
 * Nome livre para uma cópia (RF-10.3, RF-10.7): "Truco" vira "Truco (2)",
 * ou "Truco (3)" se "Truco (2)" já existe.
 */
export function copyName(name: string, existing: readonly string[]): string {
  const base = name.trim().replace(/\s\(\d+\)$/, '');
  const taken = new Set(existing.map(gameKey));
  if (!taken.has(gameKey(base))) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})`;
    if (!taken.has(gameKey(candidate))) return candidate;
  }
}

/** Preset com o mesmo nome do jogo (para usar os pesos dele no ranking), se houver. */
export function presetForGame<T extends { name: string }>(
  presets: readonly T[],
  key: string,
): T | undefined {
  return presets.find((p) => gameKey(p.name) === key);
}

/** Presets de exemplo que já vêm no app (RF-10.6). */
export const EXAMPLE_PRESETS: { name: string; config: PresetConfig }[] = [
  {
    name: 'Truco',
    config: {
      match: {
        turnUnit: 'none',
        rules: { reverse: false, skip: false, eliminate: false },
        scoring: {
          by: 'team',
          allowNegative: false,
          win: { winner: 'highest', end: { type: 'score', target: 12 } },
          tie: 'draw',
        },
        shortcuts: [],
      },
      order: 'list',
      weights: DEFAULT_WEIGHTS,
    },
  },
  {
    name: 'Tranca',
    config: {
      match: {
        turnUnit: 'team',
        rules: { reverse: false, skip: false, eliminate: false },
        scoring: {
          by: 'team',
          allowNegative: true,
          win: { winner: 'highest', end: { type: 'score', target: 3000 } },
          tie: 'draw',
        },
        shortcuts: [],
      },
      order: 'list',
      weights: DEFAULT_WEIGHTS,
    },
  },
  {
    name: 'Copas',
    config: {
      match: {
        turnUnit: 'player',
        rules: { reverse: false, skip: false, eliminate: false },
        scoring: {
          by: 'player',
          allowNegative: false,
          win: { winner: 'lowest', end: { type: 'score', target: 100 } },
          tie: 'draw',
        },
        shortcuts: [],
      },
      order: 'list',
      weights: DEFAULT_WEIGHTS,
    },
  },
  {
    name: 'Mímica',
    config: {
      match: {
        turnUnit: 'teamRotation',
        rules: { reverse: false, skip: false, eliminate: false },
        scoring: {
          by: 'team',
          allowNegative: false,
          win: { winner: 'highest', end: { type: 'score', target: 10 } },
          tie: 'draw',
        },
        timer: { seconds: 60, onExpire: 'pass', alert: { vibrate: true, sound: true } },
        shortcuts: [],
      },
      order: 'list',
      weights: DEFAULT_WEIGHTS,
    },
  },
];

/** Prefixo do texto do QR code de um preset (RF-10.7), com a versão do formato. */
export const PRESET_QR_PREFIX = 'auxiliar-de-jogos:preset:1:';

/**
 * Texto do QR code (RF-10.7): só o nome e a configuração. Listas de palavras
 * próprias não entram.
 */
export function encodePresetShare(name: string, config: PresetConfig): string {
  return PRESET_QR_PREFIX + JSON.stringify({ n: name, c: normalizePresetConfig(config) });
}

/** Lê o texto de um QR code de preset, ou null se não for um preset válido. */
export function decodePresetShare(text: string): { name: string; config: PresetConfig } | null {
  if (!text.startsWith(PRESET_QR_PREFIX)) return null;
  try {
    const data: unknown = JSON.parse(text.slice(PRESET_QR_PREFIX.length));
    if (typeof data !== 'object' || data === null) return null;
    const { n, c } = data as { n?: unknown; c?: unknown };
    if (typeof n !== 'string' || gameKey(n) === '' || typeof c !== 'object' || c === null)
      return null;
    return {
      name: n.trim().slice(0, MAX_PRESET_NAME),
      config: normalizePresetConfig(c as Partial<PresetConfig>),
    };
  } catch {
    return null;
  }
}
