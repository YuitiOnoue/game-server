/**
 * Presets / jogos configurados (docs/requisitos/funcionalidades/presets.md, RF-10):
 * configuração da partida, atalhos de utilitários e pesos do ranking, salvos com o
 * nome do jogo, ou a configuração do Impostor ou da Fodinha. TypeScript puro: sem
 * dependência de React Native ou do banco.
 */

import { MIN_PHRASE_PLAYERS, ADIVINHE_A_FRASE } from './adivinhe-a-frase';
import {
  MIN_FODINHA_PLAYERS,
  DEFAULT_FODINHA_LIVES,
  MIN_FODINHA_LIVES,
  MAX_FODINHA_LIVES,
  type FodinhaMode,
} from './fodinha';
import { groupWordsPerPlayer } from './group-words';
import {
  MIN_PARTICIPANTS,
  minPlayersForPreset,
  normalizePresetImpostorConfig,
  sharedImpostorConfig,
  SECRET_PLACE_CATEGORY,
  type ImpostorConfig,
  type ImpostorPresetConfig,
} from './impostor';
import { acceptsTable, type MatchConfig } from './match';
import { MIN_TOP5_PLAYERS } from './meu-top-5';
import { MIME_GAME_NAME, MIN_FORBIDDEN_PLAYERS, MIN_SOLO_PLAYERS } from './palavra-proibida';
import { missingPlayers } from './player-count';
import { MIN_QSE_PLAYERS } from './quem-sou-eu';
import { MIN_MOST_LIKELY_PLAYERS, MOST_LIKELY } from './quem-e-mais-provavel';
import { MAX_SECRET_ORDER_PLAYERS, MIN_SECRET_ORDER_PLAYERS, SECRET_ORDER } from './ordem-secreta';
import { DEFAULT_WEIGHTS, gameKey, normalizeWeights, type RankingWeights } from './ranking';
import { DEFAULT_SCORING } from './scoring';
import { MIN_ROLES_PLAYERS } from './secret-roles';
import { MIN_STOP_PLAYERS } from './stop';
import { cardExample, validTable } from './table';
import { ORDER_VIEWS } from './turns';

/** Utilitários que podem aparecer como atalho na tela da partida (RF-10.1). */
export type UtilityShortcut =
  'dados' | 'roleta' | 'contadores' | 'dedos' | 'timer' | 'palavras' | 'campainha';

export const UTILITY_SHORTCUTS: { value: UtilityShortcut; label: string }[] = [
  { value: 'dados', label: 'Dados e moeda' },
  { value: 'roleta', label: 'Roleta' },
  { value: 'timer', label: 'Timer' },
  { value: 'contadores', label: 'Contadores' },
  { value: 'dedos', label: 'Dedos na tela' },
  { value: 'palavras', label: 'Palavras' },
  { value: 'campainha', label: 'Campainha' },
];

/** Ordem inicial dos turnos (RF-03.4). */
export type StartOrder = 'list' | 'shuffle';

export type FodinhaPresetConfig = { initialLives: number; mode: FodinhaMode };
export const DEFAULT_FODINHA_PRESET: FodinhaPresetConfig = {
  initialLives: DEFAULT_FODINHA_LIVES,
  mode: 'automatic',
};

export type PresetConfig = {
  /** RF-10.12: só vidas e modo, sem placar, ordem ou pesos próprios. */
  fodinha?: FodinhaPresetConfig;
  match: MatchConfig;
  order: StartOrder;
  weights: RankingWeights;
  /**
   * RF-10.9: com este campo, o preset é do Impostor e começa uma partida do Impostor
   * com esta configuração; `match`, `order` e `weights` ficam no padrão e não valem.
   */
  impostor?: ImpostorPresetConfig;
};

/** Tipo do preset (RF-10.9): partida de placar, Impostor ou Fodinha. */
export type PresetKind = 'match' | 'impostor' | 'fodinha';

export function presetKindOf(config: Pick<PresetConfig, 'impostor' | 'fodinha'>): PresetKind {
  return config.impostor ? 'impostor' : config.fodinha ? 'fodinha' : 'match';
}

// RF-10.8: jogos sem preset têm valores próprios, separados dos IDs positivos do banco.
export const CUSTOM = 0;
export const IMPOSTOR = -1;
export const FODINHA = -2;
export const PHRASE_GAME = -3;
export const QUEM_SOU_EU = -4;
export const STOP = -5;
export const FORBIDDEN_WORD = -6;
export const SECRET_ROLES = -7;
export const MY_TOP_5 = -8;
export const MIME_GAME = -9;
export const SECRET_ORDER_GAME = -10;
export const MOST_LIKELY_GAME = -11;
const FREE_GAME = { value: CUSTOM, label: 'Partida livre' } as const;
export const BUILT_IN_GAMES = [
  { value: IMPOSTOR, label: 'Impostor' },
  { value: FODINHA, label: 'Fodinha' },
  { value: QUEM_SOU_EU, label: 'Quem sou eu?' },
  { value: STOP, label: 'Stop' },
  { value: FORBIDDEN_WORD, label: 'Palavra proibida' },
  { value: SECRET_ROLES, label: 'Funções secretas' },
  { value: SECRET_ORDER_GAME, label: SECRET_ORDER },
] as const;
const BUILT_IN_MIN_PLAYERS: Record<BuiltInGame, number> = {
  [IMPOSTOR]: MIN_PARTICIPANTS,
  [FODINHA]: MIN_FODINHA_PLAYERS,
  [QUEM_SOU_EU]: MIN_QSE_PLAYERS,
  [STOP]: MIN_STOP_PLAYERS,
  [FORBIDDEN_WORD]: MIN_FORBIDDEN_PLAYERS,
  [SECRET_ROLES]: MIN_ROLES_PLAYERS,
  [SECRET_ORDER_GAME]: MIN_SECRET_ORDER_PLAYERS,
};
export type BuiltInGame = (typeof BUILT_IN_GAMES)[number]['value'];

/** Partida offline (tudo no celular do host) ou online (cada um no próprio), RF-10.14. */
export type MatchMode = 'offline' | 'online';
/** Jogos prontos que também usam o aparelho de cada um (RF-14.12). */
const ONLINE_BUILT_INS: ReadonlySet<BuiltInGame> = new Set([
  IMPOSTOR,
  QUEM_SOU_EU,
  STOP,
  FORBIDDEN_WORD,
  SECRET_ROLES,
  SECRET_ORDER_GAME,
]);
/** Jogos que só existem na Partida online; aparecem sempre nela. */
const ONLINE_ONLY_GAMES = [
  { value: PHRASE_GAME, label: ADIVINHE_A_FRASE, min: MIN_PHRASE_PLAYERS },
  { value: MY_TOP_5, label: 'Meu top 5', min: MIN_TOP5_PLAYERS },
  { value: MOST_LIKELY_GAME, label: MOST_LIKELY, min: MIN_MOST_LIKELY_PLAYERS },
  // MIM-06.1: "Sem times" começa com menos jogadores.
  { value: MIME_GAME, label: MIME_GAME_NAME, min: MIN_SOLO_PLAYERS },
] as const;

export function presetLabel(name: string): string {
  return [FREE_GAME, ...BUILT_IN_GAMES, ...ONLINE_ONLY_GAMES].some(
    // O preset de exemplo se chama Mímica e só existe na offline, onde o jogo não aparece.
    (game) => game.value !== MIME_GAME && gameKey(game.label) === gameKey(name),
  )
    ? name + ' (preset)'
    : name;
}

function presetMinPlayers(config: PresetConfig): number {
  if (config.impostor) return minPlayersForPreset(config.impostor);
  return config.fodinha ? MIN_FODINHA_PLAYERS : (config.match.table?.minPlayers ?? 0);
}

export type GameOption = {
  value: number;
  label: string;
  /** RF-10.13: faltam jogadores. O jogo aparece desabilitado, com este motivo. */
  disabledReason?: string;
  /** RF-10.14: na Partida offline, o jogo também está na online. */
  online?: boolean;
};

/** Jogos do seletor da Partida offline ou da online (RF-10.4, RF-10.8, RF-10.13, RF-10.14). */
export function gameOptions(
  mode: MatchMode,
  presets: readonly { id: number; name: string; config: PresetConfig; hidden: boolean }[],
  hidden: ReadonlySet<BuiltInGame>,
  players: number,
  activeFodinha: boolean,
): GameOption[] {
  const option = (value: number, label: string, min: number): GameOption => {
    const disabledReason =
      value === SECRET_ORDER_GAME && players > MAX_SECRET_ORDER_PLAYERS
        ? `Até ${MAX_SECRET_ORDER_PLAYERS} jogadores.`
        : missingPlayers(min, players);
    return { value, label, ...(disabledReason ? { disabledReason } : {}) };
  };
  const builtIns = BUILT_IN_GAMES.filter(({ value }) => !hidden.has(value));
  const available = presets.filter(
    ({ hidden, config }) => !hidden && !(config.fodinha && activeFodinha),
  );
  if (mode === 'online') {
    return [
      ...available
        .filter((p) => p.config.impostor)
        .map((p) => option(p.id, presetLabel(p.name), presetMinPlayers(p.config))),
      ...builtIns
        .filter((g) => ONLINE_BUILT_INS.has(g.value))
        .map((g) =>
          option(
            g.value,
            g.label,
            // PRO-07.1: só a online tem a opção "Sem times".
            g.value === FORBIDDEN_WORD ? MIN_SOLO_PLAYERS : BUILT_IN_MIN_PLAYERS[g.value],
          ),
        ),
      ...ONLINE_ONLY_GAMES.map((g) => option(g.value, g.label, g.min)),
    ];
  }
  return [
    FREE_GAME,
    ...available.map((p) => ({
      ...option(p.id, presetLabel(p.name), presetMinPlayers(p.config)),
      ...(p.config.impostor ? { online: true } : {}),
    })),
    ...builtIns.map((g) => ({
      ...option(g.value, g.label, BUILT_IN_MIN_PLAYERS[g.value]),
      ...(ONLINE_BUILT_INS.has(g.value) ? { online: true } : {}),
    })),
  ];
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  turnUnit: 'player',
  rules: { reverse: false, skip: false, eliminate: false },
  scoring: DEFAULT_SCORING,
};

/**
 * Partida livre (RF-10.4): ponto de partida da Partida offline sem preset. Por jogador,
 * fim manual e atalho para dados e moeda.
 */
export const FREE_MATCH_CONFIG: MatchConfig = {
  ...DEFAULT_MATCH_CONFIG,
  shortcuts: ['dados'],
};

export const DEFAULT_PRESET_CONFIG: PresetConfig = {
  match: DEFAULT_MATCH_CONFIG,
  order: 'list',
  weights: DEFAULT_WEIGHTS,
};

/** Regras da Partida livre guardadas na sessão (RF-10.16). */
export type FreeMatchRules = Pick<PresetConfig, 'match' | 'order'>;

export const MAX_PRESET_NAME = 40;

/**
 * Completa uma configuração salva com os valores padrão. Protege presets salvos
 * (ou importados) com uma versão antiga do formato.
 */
export function normalizePresetConfig(
  config: Partial<PresetConfig> | null | undefined,
): PresetConfig {
  if (config?.fodinha && typeof config.fodinha === 'object' && !config.impostor) {
    const { initialLives, mode } = config.fodinha;
    return {
      ...DEFAULT_PRESET_CONFIG,
      fodinha: {
        initialLives: Number.isInteger(initialLives)
          ? Math.max(MIN_FODINHA_LIVES, Math.min(MAX_FODINHA_LIVES, initialLives))
          : DEFAULT_FODINHA_LIVES,
        mode: mode === 'manual' ? 'manual' : 'automatic',
      },
    };
  }
  const {
    orderView,
    hitPoints,
    offerCloseRound,
    adjustOnClose,
    groupWords,
    ...match
  }: Partial<MatchConfig> = config?.match ?? {};
  const words = groupWordsPerPlayer(groupWords);
  return {
    match: {
      ...DEFAULT_MATCH_CONFIG,
      ...match,
      // Modo de exibição da ordem desconhecido volta ao padrão (RF-03.9).
      ...(orderView && ORDER_VIEWS.includes(orderView) ? { orderView } : {}),
      // Pontos por acerto (RF-05.12): inteiro positivo; outro valor desliga a pergunta.
      ...(Number.isInteger(hitPoints) && (hitPoints as number) > 0 ? { hitPoints } : {}),
      ...(adjustOnClose === true ? { adjustOnClose } : {}),
      ...(offerCloseRound === true ? { offerCloseRound } : {}),
      ...(words !== undefined && match.shortcuts?.includes('palavras')
        ? { groupWords: words }
        : {}),
      rules: { ...DEFAULT_MATCH_CONFIG.rules, ...match.rules },
      scoring: { ...DEFAULT_SCORING, ...match.scoring },
      shortcuts: (match.shortcuts ?? []).filter((s) =>
        UTILITY_SHORTCUTS.some((u) => u.value === s),
      ),
    },
    order: config?.order === 'shuffle' ? 'shuffle' : 'list',
    weights: normalizeWeights(config?.weights),
    ...(typeof config?.impostor === 'object' && config.impostor !== null
      ? {
          impostor: normalizePresetImpostorConfig(config.impostor as Partial<ImpostorConfig>),
        }
      : {}),
  };
}

/** Configuração nova de preset do Impostor (RF-10.9), com o padrão do jogo. */
export function defaultImpostorPresetConfig(): PresetConfig {
  return { ...DEFAULT_PRESET_CONFIG, impostor: normalizePresetImpostorConfig(null) };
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
export const EXAMPLE_PRESETS: { name: string; config: PresetConfig; hidden?: boolean }[] = [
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
        // RF-05.13 ligado nos presets de exemplo de cartas (migração 0028).
        adjustOnClose: true,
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
        // RF-05.13 ligado nos presets de exemplo de cartas (migração 0028).
        adjustOnClose: true,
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
        // RF-05.13 ligado nos presets de exemplo de cartas (migração 0028).
        adjustOnClose: true,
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
        // RF-05.12, RF-03.10: "Time 2 acertou?" ao passar a vez e fechar a rodada.
        hitPoints: 1,
        offerCloseRound: true,
        // RF-08.8: a palavra da mímica sai do utilitário Palavras.
        shortcuts: ['palavras'],
      },
      order: 'list',
      weights: DEFAULT_WEIGHTS,
    },
  },
  {
    // LOC-09: o Impostor com um lugar do dicionário, sem dica, com a lista de lugares e
    // o palpite escolhido nela, duração dinâmica e 8 minutos.
    name: 'Local secreto',
    config: {
      match: { ...DEFAULT_MATCH_CONFIG, shortcuts: [] },
      order: 'list',
      weights: DEFAULT_WEIGHTS,
      impostor: {
        wordSource: 'dictionary',
        dictionaryCategory: SECRET_PLACE_CATEGORY,
        length: 'dynamic',
        impostorCount: 1,
        impostorGetsHint: false,
        impostorCanGuess: true,
        voting: 'open',
        timer: { enabled: true, seconds: 8 * 60 },
        points: { innocents: 1, impostors: 2 },
        wordList: true,
      },
    },
  },
  {
    name: 'Fodinha 2',
    hidden: true,
    config: {
      match: { ...DEFAULT_MATCH_CONFIG, turnUnit: 'none', shortcuts: [], table: cardExample },
      order: 'list',
      weights: DEFAULT_WEIGHTS,
    },
  },
];

/**
 * LOC-09.2: identifica o exemplo intacto pelo JSON compacto das migrações 0020/0026.
 * Presets criados ou salvos pelo usuário têm a configuração completa normalizada.
 * Assim até salvar "Aberta" no online é uma escolha explícita, não o padrão de fábrica.
 */
export function isFactoryLocalSecretPreset(preset: {
  name: string;
  config: Partial<PresetConfig>;
}): boolean {
  const example = EXAMPLE_PRESETS.find((p) => p.name === 'Local secreto')!;
  const { config } = preset;
  return (
    gameKey(preset.name) === gameKey(example.name) &&
    Object.keys(config).length === 2 &&
    config.order === 'list' &&
    JSON.stringify(config.impostor) === JSON.stringify(example.config.impostor)
  );
}

/** LOC-09.2: só o Local secreto de fábrica começa com votação fechada no online. */
export function impostorPresetForMode(
  preset: { config: PresetConfig; factoryLocalSecret?: true },
  mode: MatchMode,
): ImpostorPresetConfig | undefined {
  const { impostor } = preset.config;
  return impostor && preset.factoryLocalSecret && mode === 'online'
    ? { ...impostor, voting: 'closed' }
    : impostor;
}

/** Prefixo do texto do QR code de um preset (RF-10.7), com a versão do formato. */
export const PRESET_QR_PREFIX = 'auxiliar-de-jogos:preset:1:';
/**
 * Prefixo do preset do Impostor (RF-10.9). Versão própria para que um app antigo
 * recuse o QR code em vez de importá-lo como partida de placar.
 */
export const IMPOSTOR_PRESET_QR_PREFIX = 'auxiliar-de-jogos:preset:2:';
export const FODINHA_PRESET_QR_PREFIX = 'auxiliar-de-jogos:preset:3:';
/** Preset com componentes da mesa (RF-21.7). */
export const TABLE_QR_PREFIX = 'auxiliar-de-jogos:preset:4:';

/**
 * Texto do QR code (RF-10.7): só o nome e a configuração. Listas de palavras
 * próprias não entram.
 */
export function encodePresetShare(name: string, config: PresetConfig): string {
  const normalized = normalizePresetConfig(config);
  const prefix = normalized.fodinha
    ? FODINHA_PRESET_QR_PREFIX
    : normalized.impostor
      ? IMPOSTOR_PRESET_QR_PREFIX
      : normalized.match.table
        ? TABLE_QR_PREFIX
        : PRESET_QR_PREFIX;
  // IMP-01.10: a "Dinâmica" vai como "Várias rodadas" para um app antigo.
  const shared = normalized.impostor
    ? { ...normalized, impostor: sharedImpostorConfig(normalized.impostor) }
    : normalized;
  return prefix + JSON.stringify({ n: name, c: shared });
}

/** Lê o texto de um QR code de preset, ou null se não for um preset válido. */
export function decodePresetShare(text: string): { name: string; config: PresetConfig } | null {
  const prefix = [
    TABLE_QR_PREFIX,
    PRESET_QR_PREFIX,
    IMPOSTOR_PRESET_QR_PREFIX,
    FODINHA_PRESET_QR_PREFIX,
  ].find((p) => text.startsWith(p));
  if (!prefix) return null;
  try {
    const data: unknown = JSON.parse(text.slice(prefix.length));
    if (typeof data !== 'object' || data === null) return null;
    const { n, c } = data as { n?: unknown; c?: unknown };
    if (typeof n !== 'string' || gameKey(n) === '' || typeof c !== 'object' || c === null)
      return null;
    const config = normalizePresetConfig(c as Partial<PresetConfig>);
    if (prefix === TABLE_QR_PREFIX) {
      if (
        !validTable(config.match.table) ||
        !acceptsTable(config.match) ||
        config.impostor ||
        config.fodinha
      )
        return null;
    } else if (config.match.table !== undefined) return null;
    if ((prefix === FODINHA_PRESET_QR_PREFIX) !== !!config.fodinha) return null;
    return {
      name: n.trim().slice(0, MAX_PRESET_NAME),
      config,
    };
  } catch {
    return null;
  }
}
