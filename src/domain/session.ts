/**
 * Regras de sessão e jogadores (docs/requisitos/funcionalidades/sessao-e-jogadores.md, RF-01).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

export const MIN_PLAYERS = 1;
export const MAX_PLAYER_NAME_LENGTH = 30;
export const MAX_SESSION_NAME_LENGTH = 40;

const pad = (n: number) => n.toString().padStart(2, '0');

/** Data e hora no formato brasileiro, ex. "30/11/2026 20:15". */
export function formatDateTime(date: Date): string {
  return (
    `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Nome padrão da sessão: data e hora de criação (RF-01.1). */
export function defaultSessionName(date: Date): string {
  return formatDateTime(date);
}

/** "1 jogador", "3 jogadores". */
export function formatPlayerCount(count: number): string {
  return `${count} ${count === 1 ? 'jogador' : 'jogadores'}`;
}

type SessionActivity = { id: number; createdAt: Date; lastOpenedAt: Date | null };

/** Momento da última atividade: última abertura ou, se nunca aberta, a criação. */
export function lastActivity(session: SessionActivity): Date {
  return session.lastOpenedAt ?? session.createdAt;
}

/**
 * Ordena sessões da mais recente para a mais antiga (RF-01.11).
 * A primeira da lista é a sessão ativa.
 */
export function sortByRecentActivity<T extends SessionActivity>(sessions: readonly T[]): T[] {
  return [...sessions].sort(
    (a, b) => lastActivity(b).getTime() - lastActivity(a).getTime() || b.id - a.id,
  );
}

/** Remove espaços nas pontas e espaços repetidos. */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Usa o nome digitado ou, se vazio, a data e hora (RF-01.1). */
export function resolveSessionName(input: string, now: Date): string {
  const name = normalizeName(input);
  return name.length > 0 ? name : defaultSessionName(now);
}

/** Chave de comparação: ignora maiúsculas/minúsculas e acentos. */
/** Chave de comparação de nomes: ignora maiúsculas, acentos e espaços extras. */
export function nameKey(name: string): string {
  return normalizeName(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR');
}

export type PlayerNameError = 'empty' | 'tooLong' | 'duplicate';

/**
 * Valida o nome de um jogador (RF-01.10: nomes não se repetem na sessão).
 * `ignoreIndex` permite editar um jogador sem conflitar com o próprio nome.
 */
export function validatePlayerName(
  name: string,
  existing: readonly string[],
  ignoreIndex?: number,
): PlayerNameError | null {
  const normalized = normalizeName(name);
  if (normalized.length === 0) return 'empty';
  if (normalized.length > MAX_PLAYER_NAME_LENGTH) return 'tooLong';
  const key = nameKey(normalized);
  const duplicate = existing.some((other, i) => i !== ignoreIndex && nameKey(other) === key);
  return duplicate ? 'duplicate' : null;
}

export const playerNameErrorMessage: Record<PlayerNameError, string> = {
  empty: 'Digite um nome.',
  tooLong: `Use no máximo ${MAX_PLAYER_NAME_LENGTH} caracteres.`,
  duplicate: 'Já existe um jogador com esse nome.',
};

/** Sessão precisa de pelo menos 1 jogador (RF-01.9). */
export function canCreateSession(players: readonly string[]): boolean {
  return players.length >= MIN_PLAYERS;
}

/** Move um item da lista para outra posição, sem alterar a original (RF-01.2). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) {
    return [...list];
  }
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
