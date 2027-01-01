import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

import type { CharacterEntry, CharacterResult, RepeatRule } from '../domain/characters';
import type { PhraseGame, PhrasePearl, PhrasePlayer } from '../domain/adivinhe-a-frase';
import type { CounterEntry } from '../domain/counters';
import type { DiceSelection, RollGroup, RollKind } from '../domain/dice';
import type { ResultMember } from '../domain/external-result';
import type { FodinhaFinalLives, FodinhaState } from '../domain/fodinha';
import type { ImpostorConfig, ImpostorGame } from '../domain/impostor';
import type { MatchState } from '../domain/match';
import type { SecretOrderRound } from '../domain/ordem-secreta';
import type { FreeMatchRules, PresetConfig } from '../domain/preset';
import type { RolesConfig, RolesState } from '../domain/secret-roles';
import type { QseResultRow } from '../domain/qse-result';
import type { QseState } from '../domain/quem-sou-eu';
import type { MostLikelyGame } from '../domain/quem-e-mais-provavel';
import type { ChessClock } from '../domain/chess-clock';
import type { PlayerClock, TimerSettings } from '../domain/timer';
import type { WheelSource } from '../domain/wheel';
import { EMPTY_CONSTRAINTS, type TeamConstraints } from '../domain/teams';

export const sessions = sqliteTable('sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  /** 'open' = aberta; 'archived' = encerrada, somente consulta (RF-01.5). */
  status: text('status', { enum: ['open', 'archived'] })
    .notNull()
    .default('open'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
  /**
   * Última vez que a sessão foi aberta. A sessão aberta mais recente é a ativa (RF-01.11).
   * Nulo em sessões que nunca foram abertas depois de criadas.
   */
  lastOpenedAt: integer('last_opened_at', { mode: 'timestamp_ms' }),
  /**
   * Último jogo começado pela Partida offline ou online (RF-10.15): id do preset, ou o valor
   * próprio dos jogos sem preset (`CUSTOM`, `IMPOSTOR`, …). Nulo antes do primeiro jogo.
   */
  lastGame: integer('last_game'),
  /** Regras com que a última Partida livre começou (RF-10.16). Nulo antes da primeira. */
  freeMatch: text('free_match', { mode: 'json' }).$type<FreeMatchRules>(),
});

export const players = sqliteTable(
  'players',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Ordem do jogador na sessão (RF-01.2). */
    position: integer('position').notNull(),
  },
  (table) => [
    index('players_session_idx').on(table.sessionId),
    uniqueIndex('players_session_name_unique').on(table.sessionId, table.name),
  ],
);

export type Session = typeof sessions.$inferSelect;
export type Player = typeof players.$inferSelect;

/** RF-01.15: a cor fica na sessão para identificar também jogadores que já saíram. */
export const playerColors = sqliteTable(
  'player_colors',
  {
    playerId: integer('player_id').primaryKey(),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    slot: integer('slot').notNull(),
  },
  (table) => [index('player_colors_session_idx').on(table.sessionId)],
);

/** Perfil de jogador (RF-18): a mesma pessoa em várias sessões. Não pertence a nenhuma sessão. */
export const profiles = sqliteTable('profiles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

/**
 * Perfil de cada jogador da sessão (RF-18.2). Sem FK para `players`: quem saiu da sessão
 * continua ligado ao perfil, porque as partidas guardam o id dele.
 */
export const playerProfiles = sqliteTable(
  'player_profiles',
  {
    playerId: integer('player_id').primaryKey(),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    profileId: integer('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('player_profiles_session_idx').on(table.sessionId),
    index('player_profiles_profile_idx').on(table.profileId),
  ],
);

/** Configuração do sorteio salva por sessão, inclusive as restrições (RF-02.5). */
export const teamDrawSettings = sqliteTable('team_draw_settings', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  mode: text('mode', { enum: ['random', 'manual', 'ranked'] })
    .notNull()
    .default('random'),
  /** Jogo escolhido no modo ranqueado (chave do ranking, RF-02.3.2). */
  rankedGame: text('ranked_game'),
  /** Força do modo ranqueado: resultados da sessão ou níveis de uma lista (RF-02.3.5). */
  rankedSource: text('ranked_source', { enum: ['results', 'levels'] })
    .notNull()
    .default('results'),
  /** Lista de personagens cujos níveis equilibram os times (RF-02.3.5). Sem FK: a lista é global. */
  rankedListId: integer('ranked_list_id'),
  sizingBy: text('sizing_by', { enum: ['teamCount', 'playersPerTeam'] })
    .notNull()
    .default('teamCount'),
  sizingValue: integer('sizing_value').notNull().default(2),
  constraints: text('constraints', { mode: 'json' })
    .$type<TeamConstraints>()
    .notNull()
    .default(EMPTY_CONSTRAINTS),
  /** Sem uso na tela: times à mão saem de fixar todos os jogadores (RF-02.2). */
  manualAssignment: text('manual_assignment', { mode: 'json' })
    .$type<Record<number, number>>()
    .notNull()
    .default({}),
});

/** Sorteio de times realizado. Só o último de cada sessão é mantido (RF-02.9). */
export const teamDraws = sqliteTable(
  'team_draws',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    mode: text('mode', { enum: ['random', 'manual', 'ranked'] }).notNull(),
    teamCount: integer('team_count').notNull(),
    /** Sorteio ranqueado (RF-02.3): nome do jogo e força média de cada time. */
    rankedGame: text('ranked_game'),
    teamStrengths: text('team_strengths', { mode: 'json' }).$type<number[]>(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('team_draws_session_idx').on(table.sessionId)],
);

/**
 * Jogadores de cada time do sorteio. Remover um jogador da sessão o tira do time
 * (ON DELETE CASCADE), mantendo o restante do sorteio (RF-01.7).
 */
export const teamDrawMembers = sqliteTable(
  'team_draw_members',
  {
    drawId: integer('draw_id')
      .notNull()
      .references(() => teamDraws.id, { onDelete: 'cascade' }),
    playerId: integer('player_id')
      .notNull()
      .references(() => players.id, { onDelete: 'cascade' }),
    teamIndex: integer('team_index').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [primaryKey({ columns: [table.drawId, table.playerId] })],
);

export type TeamDrawSettings = typeof teamDrawSettings.$inferSelect;

/** Dados personalizados, salvos apenas na sessão em que foram criados (RF-06.8, RF-06.12). */
export const customDice = sqliteTable(
  'custom_dice',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Texto de cada face, na ordem. */
    faces: text('faces', { mode: 'json' }).$type<string[]>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('custom_dice_session_idx').on(table.sessionId)],
);

/** Quantidades escolhidas na tela de dados, mantidas na sessão (RF-06.9). */
export const diceSelections = sqliteTable('dice_selections', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  counts: text('counts', { mode: 'json' }).$type<DiceSelection>().notNull().default({}),
  /** Intervalo do dado "Número" (RF-06.13). */
  numberMin: integer('number_min').notNull().default(1),
  numberMax: integer('number_max').notNull().default(100),
});

/**
 * Jogadas de dados da sessão (RF-06.11). O resultado guarda os nomes dos dados
 * no momento da jogada, então editar ou excluir um dado não altera o histórico.
 */
export const diceRolls = sqliteTable(
  'dice_rolls',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    groups: text('groups', { mode: 'json' }).$type<RollGroup[]>().notNull(),
    total: integer('total'),
    /** Origem da jogada (RF-06.11): tela de dados ou roleta. Cada uma tem o seu histórico. */
    kind: text('kind', { enum: ['dice', 'wheel'] })
      .$type<RollKind>()
      .notNull()
      .default('dice'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('dice_rolls_session_idx').on(table.sessionId)],
);

export type CustomDieRow = typeof customDice.$inferSelect;
export type DiceRoll = typeof diceRolls.$inferSelect;

/**
 * Presets / jogos configurados (RF-10). Valem para todas as sessões. Os de exemplo
 * (RF-10.6) entram pela migração e podem ser editados ou excluídos como os outros.
 */
export const presets = sqliteTable('presets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  config: text('config', { mode: 'json' }).$type<PresetConfig>().notNull(),
  /** Escondido da escolha ao começar uma partida (RF-10.8). Continua na lista de presets. */
  hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type PresetRow = typeof presets.$inferSelect;

/**
 * Partidas da sessão (RF-01.3). O estado inteiro da partida (vez, placar, desfazer)
 * fica em JSON e é salvo a cada ação, para retomar de onde parou (RF-01.6).
 * Várias podem estar em andamento, uma por jogo (RF-01.3).
 */
export const matches = sqliteTable(
  'matches',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['playing', 'finished'] })
      .notNull()
      .default('playing'),
    state: text('state', { mode: 'json' }).$type<MatchState>().notNull(),
    /** Nome do jogo: agrupa o ranking da sessão (RF-02.3.2). */
    gameName: text('game_name'),
    /**
     * Preset de onde veio a configuração, para "Salvar também no preset" (RF-10.5).
     * Sem chave estrangeira (o SQLite não a cria num ALTER TABLE com ON DELETE): ao
     * excluir o preset, o repositório limpa este campo.
     */
    presetId: integer('preset_id'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
  },
  (table) => [index('matches_session_idx').on(table.sessionId)],
);

export type MatchRow = typeof matches.$inferSelect;

/** Última configuração do Impostor usada na sessão (IMP-01.9). */
export const impostorSettings = sqliteTable('impostor_settings', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  config: text('config', { mode: 'json' }).$type<ImpostorConfig>().notNull(),
  /**
   * Configuração da próxima partida quando ela vem de um preset do Impostor (RF-10.9).
   * Vale só para essa partida e não troca a última usada (`config`, IMP-01.9).
   */
  nextConfig: text('next_config', { mode: 'json' }).$type<ImpostorConfig>(),
});

/**
 * Partidas de Impostor da sessão. O estado inteiro (palavra, impostores, fase) fica
 * em JSON e é salvo a cada passo (IMP-08.1). Uma em andamento por sessão.
 * `cancelled` = encerrada sem resultado.
 */
export const impostorGames = sqliteTable(
  'impostor_games',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['playing', 'finished', 'cancelled'] })
      .notNull()
      .default('playing'),
    state: text('state', { mode: 'json' }).$type<ImpostorGame>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
  },
  (table) => [index('impostor_games_session_idx').on(table.sessionId)],
);

export type ImpostorGameRow = typeof impostorGames.$inferSelect;

/**
 * Banco de palavras da sessão no modo "jogadores" (IMP-03.5). Cada palavra guarda o
 * autor (IMP-03.3); se ele sair da sessão, a palavra fica sem autor (IMP-03.8).
 * Palavra sorteada não volta a ser sorteada (`drawnAt` preenchido).
 */
export const impostorWords = sqliteTable(
  'impostor_words',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    hint: text('hint').notNull(),
    authorId: integer('author_id').references(() => players.id, { onDelete: 'set null' }),
    drawnAt: integer('drawn_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('impostor_words_session_idx').on(table.sessionId)],
);

/** Banco de Palavras por sessão (RF-08.8), separado do Impostor. */
export const groupWords = sqliteTable(
  'group_words',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    drawnAt: integer('drawn_at', { mode: 'timestamp_ms' }),
  },
  (table) => [index('group_words_session_idx').on(table.sessionId)],
);

/**
 * Resultados de jogos fora do app (RF-02.10). `drawId` aponta para o
 * sorteio em que foi registrado e vira nulo quando um novo sorteio substitui aquele,
 * o que encerra o prazo do desfazer. Os times ficam guardados para o resumo (RF-01.8).
 */
export const externalResults = sqliteTable(
  'external_results',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    drawId: integer('draw_id').references(() => teamDraws.id, { onDelete: 'set null' }),
    gameName: text('game_name'),
    /** Índice do time vencedor; nulo = empate geral. */
    winnerTeam: integer('winner_team'),
    teams: text('teams', { mode: 'json' }).$type<ResultMember[][]>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index('external_results_session_idx').on(table.sessionId),
    index('external_results_draw_idx').on(table.drawId),
  ],
);

export type ExternalResultRow = typeof externalResults.$inferSelect;

/**
 * Tipos de contador da sessão (RF-12). Cada tipo guarda os contadores dele em JSON,
 * criados para os jogadores ou times existentes no momento da criação (RF-12.7).
 */
export const counterTypes = sqliteTable(
  'counter_types',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    scope: text('scope', { enum: ['player', 'team'] }).notNull(),
    initialValue: integer('initial_value').notNull(),
    entries: text('entries', { mode: 'json' }).$type<CounterEntry[]>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('counter_types_session_idx').on(table.sessionId)],
);

export type CounterTypeRow = typeof counterTypes.$inferSelect;

/**
 * Timer da sessão (RF-04): configuração, tempo que faltava no modo por turno, o
 * relógio por jogador e o relógio de xadrez em andamento. Ao reabrir, o timer volta
 * pausado de onde parou.
 */
export const timerStates = sqliteTable('timer_states', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  settings: text('settings', { mode: 'json' }).$type<TimerSettings>().notNull(),
  turnLeftMs: integer('turn_left_ms'),
  clock: text('clock', { mode: 'json' }).$type<PlayerClock>(),
  chessClock: text('chess_clock', { mode: 'json' }).$type<ChessClock>(),
});

/** Listas de opções da roleta, salvas na sessão (RF-06.3). */
export const wheelLists = sqliteTable(
  'wheel_lists',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    options: text('options', { mode: 'json' }).$type<string[]>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('wheel_lists_session_idx').on(table.sessionId)],
);

/**
 * Estado da roleta na sessão: origem das opções, se é sem reposição e as opções que
 * já saíram (RF-06.4).
 */
export const wheelStates = sqliteTable('wheel_states', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  source: text('source').$type<WheelSource>().notNull().default('players'),
  withoutReplacement: integer('without_replacement', { mode: 'boolean' }).notNull().default(false),
  removed: text('removed', { mode: 'json' }).$type<string[]>().notNull().default([]),
});

/**
 * Fodinha em andamento na sessão (FOD-06.1): no máximo uma. O estado inteiro fica em
 * JSON; `previous` é o estado antes da última ação, para o desfazer (FOD-05).
 * Encerrar apaga a linha (FOD-06.2).
 */
export const fodinhaGames = sqliteTable('fodinha_games', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  state: text('state', { mode: 'json' }).$type<FodinhaState>().notNull(),
  previous: text('previous', { mode: 'json' }).$type<FodinhaState>(),
});

/**
 * Fodinhas encerradas, para o histórico de partidas (RF-09.4). Guarda as vidas finais
 * de cada jogador (com o nome na hora de encerrar) e quantas rodadas foram fechadas.
 */
export const fodinhaResults = sqliteTable(
  'fodinha_results',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    lives: text('lives', { mode: 'json' }).$type<FodinhaFinalLives[]>().notNull(),
    rounds: integer('rounds').notNull(),
    /** Encerrada sem vencedor (RF-05.11): fica no histórico sem colocação. */
    stopped: integer('stopped', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('fodinha_results_session_idx').on(table.sessionId)],
);

/**
 * Dicionário de palavras (RF-08), que vale para todas as sessões. `category` vazia =
 * sem categoria. A mesma palavra não se repete na mesma categoria (comparação sem
 * maiúsculas e acentos, feita no repositório).
 */
export const dictionaryWords = sqliteTable(
  'dictionary_words',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    text: text('text').notNull(),
    category: text('category').notNull().default(''),
    hint: text('hint'),
    forbidden: text('forbidden', { mode: 'json' }).$type<string[]>().notNull().default([]),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('dictionary_words_category_idx').on(table.category)],
);

export type DictionaryWordRow = typeof dictionaryWords.$inferSelect;

/** Palavras do dicionário que já saíram na sessão, para não repetir (RF-08.3). */
export const dictionaryDraws = sqliteTable(
  'dictionary_draws',
  {
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    wordId: integer('word_id')
      .notNull()
      .references(() => dictionaryWords.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.sessionId, table.wordId] })],
);

/**
 * Preferências e marcas do app, fora de qualquer sessão (chave e valor em texto).
 * Ex.: 'whats_new_seen_version', a última versão cujas novidades foram mostradas (RNF-10).
 */
export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

/** Listas de personagens por jogador, globais como os presets (RF-16.1). */
export const characterLists = sqliteTable('character_lists', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  entries: text('entries', { mode: 'json' }).$type<CharacterEntry[]>().notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type CharacterListRow = typeof characterLists.$inferSelect;

/** Configuração da tela Sortear personagens na sessão (RF-16.5, RF-16.6). */
export const characterDrawSettings = sqliteTable('character_draw_settings', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  /** Lista escolhida. Sem FK: a lista é global e pode ser excluída. */
  listId: integer('list_id'),
  repeatRule: text('repeat_rule').$type<RepeatRule>().notNull().default('team'),
  /** Jogadores que não participam do sorteio. */
  excluded: text('excluded', { mode: 'json' }).$type<number[]>().notNull().default([]),
});

/** Último sorteio de personagens da sessão (RF-16.6). */
export const characterDraws = sqliteTable('character_draws', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  listName: text('list_name').notNull(),
  results: text('results', { mode: 'json' }).$type<CharacterDrawResult[]>().notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type CharacterDrawResult = CharacterResult;

/**
 * "Quem sou eu?" em andamento na sessão (QSE-06.1), um por sessão. `previous` guarda o estado
 * antes da última jogada, para o desfazer (QSE-06.2).
 */
export const qseGames = sqliteTable('qse_games', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  state: text('state', { mode: 'json' }).$type<QseState>().notNull(),
  previous: text('previous', { mode: 'json' }).$type<QseState>(),
});

/** QSE-05.4: colocação final de cada "Quem sou eu?" que chegou ao fim. */
export const qseResults = sqliteTable(
  'qse_results',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    placement: text('placement', { mode: 'json' }).$type<QseResultRow[]>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('qse_results_session_idx').on(table.sessionId)],
);

/** ORD-04: rodada em andamento ou concluída, com o resultado no histórico da sessão. */
export const secretOrderRounds = sqliteTable(
  'secret_order_rounds',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    state: text('state', { mode: 'json' }).$type<SecretOrderRound>().notNull(),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    index('secret_order_rounds_session_idx').on(table.sessionId),
    uniqueIndex('secret_order_rounds_active_unique')
      .on(table.sessionId)
      .where(sql`${table.finishedAt} IS NULL`),
    check(
      'secret_order_rounds_finished',
      sql`(${table.finishedAt} IS NOT NULL) = (json_extract(${table.state}, '$.phase') = 'fim')`,
    ),
  ],
);

/** FRA-01.3: partida de Adivinhe a frase em andamento, vinculada à sala que a iniciou. */
export const phraseGames = sqliteTable('phrase_games', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: integer('session_id')
    .notNull()
    .unique()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  roomCode: text('room_code').notNull(),
  state: text('state', { mode: 'json' }).$type<PhraseGame>().notNull(),
});

/** FRA-05.3: partidas encerradas de Adivinhe a frase, para o histórico (RF-09.5). */
export const phraseResults = sqliteTable(
  'phrase_results',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    players: text('players', { mode: 'json' }).$type<PhrasePlayer[]>().notNull(),
    pearls: text('pearls', { mode: 'json' }).$type<PhrasePearl[]>().notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index('phrase_results_session_idx').on(table.sessionId)],
);

/** QMP-04 e QMP-05: partida em andamento ou resumo no histórico local. */
export const mostLikelyGames = sqliteTable(
  'most_likely_games',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    hostId: integer('host_id').notNull(),
    state: text('state', { mode: 'json' }).$type<MostLikelyGame>().notNull(),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    index('most_likely_games_session_idx').on(table.sessionId),
    uniqueIndex('most_likely_games_active_unique')
      .on(table.sessionId)
      .where(sql`${table.finishedAt} IS NULL`),
    check(
      'most_likely_games_finished',
      sql`(${table.finishedAt} IS NOT NULL) = (json_extract(${table.state}, '$.phase') = 'finished')`,
    ),
  ],
);

/** QMP-02: perguntas do banco permanente, disponíveis em todas as sessões do host. */
export const mostLikelyQuestions = sqliteTable('most_likely_questions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  text: text('text').notNull(),
  key: text('key').notNull().unique(),
});

/** Listas de funções secretas salvas, globais como as da roleta (RF-07.4). */
export const roleLists = sqliteTable('role_lists', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  config: text('config', { mode: 'json' }).$type<RolesConfig>().notNull(),
});

/** Distribuição de funções secretas da sessão e a última configuração usada (RF-07.7). */
export const roleGames = sqliteTable('role_games', {
  sessionId: integer('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  state: text('state', { mode: 'json' }).$type<RolesState>().notNull(),
});
