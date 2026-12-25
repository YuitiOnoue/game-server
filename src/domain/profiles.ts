/**
 * Perfis de jogador (docs/requisitos/funcionalidades/perfis.md, RF-18): a mesma pessoa em
 * várias sessões. TypeScript puro: sem dependência de React Native ou do banco.
 */

import { nameKey, validatePlayerName, type PlayerNameError } from './session';

export type Profile = {
  id: number;
  name: string;
  sessionCount: number;
  /** Quando a sessão mais recente da pessoa foi aberta, em milissegundos; nulo sem sessões. */
  lastSessionAt: number | null;
};

/** Quantos perfis aparecem de uma vez para adicionar; digitar o nome filtra o resto. */
export const MAX_PROFILE_SUGGESTIONS = 10;

export const profileNameErrorMessage: Record<PlayerNameError, string> = {
  empty: 'Digite um nome.',
  tooLong: 'Use um nome mais curto.',
  duplicate: 'Já existe um perfil com esse nome.',
};

/** O nome do perfil segue as regras do nome de jogador e não se repete (RF-18.5). */
export function validateProfileName(
  name: string,
  others: readonly string[],
): PlayerNameError | null {
  return validatePlayerName(name, others);
}

export function findProfile<T extends { name: string }>(
  profiles: readonly T[],
  name: string,
): T | undefined {
  const key = nameKey(name);
  return profiles.find((p) => nameKey(p.name) === key);
}

/** Quem jogou em mais sessões primeiro; empate, em ordem alfabética (RF-18.4). */
export function sortProfiles<T extends Profile>(profiles: readonly T[]): T[] {
  return [...profiles].sort(
    (a, b) =>
      b.sessionCount - a.sessionCount || nameKey(a.name).localeCompare(nameKey(b.name), 'pt-BR'),
  );
}

/**
 * Perfis para adicionar com um toque (RF-18.3): fora quem já está na lista, pelo nome ou pelo
 * perfil, e só os que combinam com o que está sendo digitado. Quem jogou há menos tempo vem
 * primeiro; no empate, como em quem estava na mesma sessão, vale a ordem de `sortProfiles`.
 */
export function suggestProfiles<T extends Profile>(
  profiles: readonly T[],
  present: { names: readonly string[]; profileIds?: readonly number[] },
  typed: string,
): T[] {
  const names = new Set(present.names.map(nameKey));
  const ids = new Set(present.profileIds);
  const filter = nameKey(typed);
  return sortProfiles(profiles)
    .sort((a, b) => (b.lastSessionAt ?? 0) - (a.lastSessionAt ?? 0))
    .filter((p) => !ids.has(p.id) && !names.has(nameKey(p.name)))
    .filter((p) => nameKey(p.name).includes(filter))
    .slice(0, MAX_PROFILE_SUGGESTIONS);
}

/** "1 sessão", "3 sessões". */
export function formatSessionCount(count: number): string {
  return `${count} ${count === 1 ? 'sessão' : 'sessões'}`;
}
