import { getTableColumns, getTableName, sql, type Column } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

import { inferRollKind, type RollGroup } from '../domain/dice';
import journal from '../../drizzle/meta/_journal.json';
import { isPlainObject, isValidBackupJson } from './backup-json';
import { columnVersion, tableVersion } from './backup-versions';
import { linkAllPlayers } from './profiles-repository';
import * as schema from './schema';
import type { AppDatabase as Database } from './types';

/**
 * Cópia de segurança em arquivo (RF-15.9). O arquivo é um JSON só com dados: nada nele vira
 * código ou SQL. Ao importar, cada tabela e cada campo é conferido contra o schema do app
 * (nome, tipo, opções permitidas, obrigatório, tamanho) antes de gravar; qualquer coisa fora
 * disso recusa o arquivo inteiro, e o banco fica como estava.
 */

/** Tabelas na ordem de gravação: quem é referenciado vem antes de quem referencia. */
export const BACKUP_TABLES: readonly SQLiteTable[] = [
  schema.sessions,
  schema.playerColors,
  schema.players,
  schema.profiles,
  schema.playerProfiles,
  schema.teamDrawSettings,
  schema.teamDraws,
  schema.teamDrawMembers,
  schema.customDice,
  schema.diceSelections,
  schema.diceRolls,
  schema.presets,
  schema.matches,
  schema.impostorSettings,
  schema.impostorGames,
  schema.impostorWords,
  schema.groupWords,
  schema.externalResults,
  schema.counterTypes,
  schema.timerStates,
  schema.wheelLists,
  schema.wheelStates,
  schema.fodinhaGames,
  schema.fodinhaResults,
  schema.dictionaryWords,
  schema.dictionaryDraws,
  schema.appSettings,
  schema.characterLists,
  schema.characterDrawSettings,
  schema.characterDraws,
  schema.qseGames,
  schema.qseResults,
  schema.phraseGames,
  schema.phraseResults,
  schema.mostLikelyGames,
  schema.mostLikelyQuestions,
  schema.secretOrderRounds,
  schema.roleLists,
  schema.roleGames,
];

const APP_ID = 'auxiliar-de-jogos';
const FILE_TYPE = 'copia-de-seguranca';
/** Versão do formato do arquivo; muda só se a estrutura do JSON mudar. */
const FORMAT_VERSION = 2;
/** Quantas migrações o banco do app tem: diz de que versão do banco a cópia veio. */
export const DATABASE_VERSION = journal.entries.length;

/** Limites contra arquivos montados para travar o app. */
export const MAX_FILE_CHARS = 20_000_000;
const MAX_TEXT_CHARS = 20_000;
const MAX_ROWS_PER_TABLE = 100_000;
const MAX_JSON_DEPTH = 32;

export class BackupError extends Error {
  constructor(
    message: string,
    /** Detalhe técnico, para testes e depuração; não aparece na tela. */
    readonly detail?: string,
  ) {
    super(message);
    this.name = 'BackupError';
  }
}

const NOT_A_BACKUP = 'Esse arquivo não é uma cópia de segurança do Auxiliar de Jogos.';
const NEWER_BACKUP = 'A cópia é de uma versão mais nova. Atualize o app e tente de novo.';
export const DAMAGED = 'O arquivo da cópia está danificado ou foi alterado.';

export type Row = Record<string, unknown>;

export type BackupFile = {
  app: typeof APP_ID;
  tipo: typeof FILE_TYPE;
  formato: number;
  banco: number;
  versaoApp: string | null;
  criadaEm: string;
  tabelas: Record<string, Row[]>;
};

/** Cópia validada, pronta para gravar. */
export type ParsedBackup = {
  criadaEm: string;
  versaoApp: string | null;
  /** Versão do banco de onde a cópia veio. */
  banco: number;
  rows: Map<SQLiteTable, Row[]>;
  /** Quantas sessões a cópia tem, para a confirmação. */
  sessionCount: number;
};

/** Linha do banco no formato do arquivo: datas viram milissegundos. */
export function exportRow(row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = value instanceof Date ? value.getTime() : value;
  }
  return out;
}

/** Lê todas as tabelas e monta o arquivo. Datas viram milissegundos. */
export function createBackup(
  db: Database,
  appVersion: string | null,
  now = new Date(),
): BackupFile {
  const tabelas: Record<string, Row[]> = {};
  for (const table of BACKUP_TABLES) {
    const rows = db.select().from(table).all() as Row[];
    tabelas[getTableName(table)] = rows.map(exportRow);
  }
  return {
    app: APP_ID,
    tipo: FILE_TYPE,
    formato: FORMAT_VERSION,
    banco: DATABASE_VERSION,
    versaoApp: appVersion,
    criadaEm: now.toISOString(),
    tabelas,
  };
}

/** Nome do arquivo baixado: auxiliar-de-jogos-AAAA-MM-DD.json, no dia local. */
export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${APP_ID}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

function jsonDepth(value: unknown, depth = 0): number {
  if (depth > MAX_JSON_DEPTH) return depth;
  if (Array.isArray(value)) {
    return value.reduce<number>((max, item) => Math.max(max, jsonDepth(item, depth + 1)), depth);
  }
  if (isPlainObject(value)) {
    return Object.values(value).reduce<number>(
      (max, item) => Math.max(max, jsonDepth(item, depth + 1)),
      depth,
    );
  }
  return depth;
}

/** A estrutura de uma coluna JSON é aceita pela cópia de segurança? */
export function isRestorableJson(table: string, key: string, value: unknown): boolean {
  return jsonDepth(value) <= MAX_JSON_DEPTH && isValidBackupJson(table, key, value);
}

/** Confere um campo contra a coluna do schema e devolve o valor como o Drizzle espera. */
function convertValue(column: Column, value: unknown, where: string): unknown {
  if (value === null) {
    if (column.notNull) throw new BackupError(DAMAGED, `${where}: obrigatório`);
    return null;
  }
  switch (column.columnType) {
    case 'SQLiteInteger':
      if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
      break;
    case 'SQLiteTimestamp':
      if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
        const date = new Date(value);
        if (Number.isFinite(date.getTime())) return date;
      }
      break;
    case 'SQLiteBoolean':
      if (typeof value === 'boolean') return value;
      break;
    case 'SQLiteText': {
      if (typeof value !== 'string' || value.length > MAX_TEXT_CHARS) break;
      const allowed = column.enumValues;
      if (allowed && allowed.length > 0 && !allowed.includes(value)) break;
      return value;
    }
    case 'SQLiteTextJson':
      return value; // A estrutura da coluna já foi conferida em convertRow.
    default:
      // Tipo de coluna novo no schema: a cópia precisa aprender a conferir antes de aceitar.
      throw new BackupError(DAMAGED, `${where}: tipo ${column.columnType} sem conferência`);
  }
  throw new BackupError(DAMAGED, `${where}: valor inválido`);
}

function convertRow(
  table: SQLiteTable,
  name: string,
  raw: unknown,
  where: string,
  version: number,
): Row {
  if (!isPlainObject(raw)) throw new BackupError(DAMAGED, `${where}: linha não é objeto`);
  const columns = getTableColumns(table) as Record<string, Column>;
  for (const key of Object.keys(raw)) {
    if (!Object.hasOwn(columns, key)) throw new BackupError(DAMAGED, `${where}: campo ${key}`);
  }
  const row: Row = {};
  for (const [key, column] of Object.entries(columns)) {
    const since = columnVersion[name]?.[key] ?? tableVersion[name] ?? DATABASE_VERSION;
    const field = `${where}.${key}`;
    if (!Object.hasOwn(raw, key)) {
      if (since <= version || (column.notNull && !column.hasDefault)) {
        throw new BackupError(DAMAGED, `${field}: faltando`);
      }
      continue;
    }
    if (since > version) throw new BackupError(DAMAGED, `${field}: fora da versão`);
    if (
      column.columnType === 'SQLiteTextJson' &&
      raw[key] !== null &&
      !isRestorableJson(name, key, raw[key])
    ) {
      throw new BackupError(DAMAGED, `${field}: estrutura inválida`);
    }
    row[key] = convertValue(column, raw[key], field);
  }
  return row;
}

/** Confere as tabelas de uma cópia ou de uma sessão recebida pela sala (RF-14.15). */
export function parseTables(
  tabelas: unknown,
  banco: number,
  tables: readonly SQLiteTable[],
): Map<SQLiteTable, Row[]> {
  if (!isPlainObject(tabelas)) throw new BackupError(DAMAGED, 'tabelas');

  const byName = new Map(tables.map((table) => [getTableName(table), table]));
  for (const name of Object.keys(tabelas)) {
    if (!byName.has(name)) throw new BackupError(DAMAGED, `tabela ${name}`);
  }

  const rows = new Map<SQLiteTable, Row[]>();
  for (const [name, table] of byName) {
    const present = Object.hasOwn(tabelas, name);
    const expected = (tableVersion[name] ?? DATABASE_VERSION) <= banco;
    if (present !== expected) {
      throw new BackupError(DAMAGED, `tabela ${name}: ${expected ? 'faltando' : 'fora da versão'}`);
    }
    const list = present ? tabelas[name] : [];
    if (!Array.isArray(list) || list.length > MAX_ROWS_PER_TABLE) {
      throw new BackupError(DAMAGED, `tabela ${name}`);
    }
    const converted = list.map((raw, index) =>
      convertRow(table, name, raw, `${name}[${index}]`, banco),
    );
    // Cópia anterior à coluna `kind`: a origem sai do rótulo, como na migração (RF-06.11).
    if (table === schema.diceRolls) {
      for (const row of converted) {
        row.kind ??= inferRollKind(row.groups as RollGroup[]);
      }
    }
    rows.set(table, converted);
  }
  return rows;
}

/** Lê o texto do arquivo e confere tudo. Lança `BackupError` com a frase para a tela. */
export function parseBackup(text: string): ParsedBackup {
  if (text.length > MAX_FILE_CHARS) throw new BackupError(NOT_A_BACKUP, 'arquivo grande demais');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError(NOT_A_BACKUP, 'não é JSON');
  }
  if (!isPlainObject(data) || data.app !== APP_ID || data.tipo !== FILE_TYPE) {
    throw new BackupError(NOT_A_BACKUP, 'identificação');
  }
  const { formato, banco, versaoApp, criadaEm, tabelas } = data;
  if (typeof formato !== 'number' || typeof banco !== 'number' || !Number.isInteger(banco)) {
    throw new BackupError(DAMAGED, 'cabeçalho');
  }
  if (formato > FORMAT_VERSION || banco > DATABASE_VERSION) {
    throw new BackupError(NEWER_BACKUP, `formato ${formato}, banco ${banco}`);
  }
  if ((formato !== 1 && formato !== FORMAT_VERSION) || banco < 1)
    throw new BackupError(DAMAGED, 'cabeçalho');
  if (typeof criadaEm !== 'string' || Number.isNaN(Date.parse(criadaEm))) {
    throw new BackupError(DAMAGED, 'criadaEm');
  }
  if (versaoApp !== null && (typeof versaoApp !== 'string' || versaoApp.length > 50)) {
    throw new BackupError(DAMAGED, 'versaoApp');
  }
  const rows = parseTables(tabelas, banco, BACKUP_TABLES);

  return {
    criadaEm,
    versaoApp: versaoApp as string | null,
    banco,
    rows,
    sessionCount: rows.get(schema.sessions)?.length ?? 0,
  };
}

/** Linhas por comando INSERT: bem abaixo do limite de parâmetros do SQLite. */
export const INSERT_CHUNK = 50;

/**
 * Troca todos os dados do app pelos da cópia, numa transação só: se algo falhar (ex.: um
 * jogador de uma sessão que não está no arquivo), nada muda.
 */
export function restoreBackup(db: Database, backup: ParsedBackup): void {
  try {
    db.transaction((tx) => {
      for (const table of [...BACKUP_TABLES].reverse()) tx.delete(table).run();
      for (const table of BACKUP_TABLES) {
        const rows = backup.rows.get(table) ?? [];
        // Cópias anteriores à tabela de cores recebem a paleta na ordem de cadastro.
        const list =
          table === schema.players ? [...rows].sort((a, b) => Number(a.id) - Number(b.id)) : rows;
        for (let i = 0; i < list.length; i += INSERT_CHUNK) {
          tx.insert(table)
            .values(list.slice(i, i + INSERT_CHUNK) as never)
            .run();
        }
      }
      // Cópia anterior aos perfis: cada jogador ganha o dele pelo nome (RF-18.2).
      if (backup.banco < tableVersion.profiles) linkAllPlayers(tx);
      // Uma cópia pode conter cores de IDs maiores que os dos jogadores ainda presentes.
      tx.run(sql`UPDATE sqlite_sequence
        SET seq = MAX(seq, COALESCE((SELECT MAX(player_id) FROM player_colors), 0))
        WHERE name = 'players'`);
    });
  } catch (error) {
    throw new BackupError(DAMAGED, error instanceof Error ? error.message : String(error));
  }
}
