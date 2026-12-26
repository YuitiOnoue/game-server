/**
 * Divisão de times (docs/requisitos/funcionalidades/times.md, RF-02).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { shuffle, type Random } from './random';

export { seededRandom, type Random } from './random';

export const MIN_TEAMS = 2;

/** Máximo de passos da busca de times antes de desistir. */
const MAX_SEARCH_STEPS = 200_000;

export type PlayerId = number;

/** Como o tamanho dos times é definido (RF-02.4). */
export type TeamSizing =
  { by: 'teamCount'; value: number } | { by: 'playersPerTeam'; value: number };

/** Restrições de formação (RF-02.5). Índices de time começam em 0. */
export type TeamConstraints = {
  /** Jogador "sentado" num time: não entra no sorteio. */
  fixed: Record<PlayerId, number>;
  /** Grupos que ficam sempre no mesmo time (ex.: casal). */
  together: PlayerId[][];
  /** Grupos cujos membros ficam sempre em times diferentes (ex.: rivais). */
  apart: PlayerId[][];
};

export const EMPTY_CONSTRAINTS: TeamConstraints = { fixed: {}, together: [], apart: [] };

/** Times sorteados: lista de times, cada um com os ids dos jogadores. */
export type Teams = PlayerId[][];

export type DrawError =
  | 'notEnoughPlayers'
  | 'fixedOutOfRange'
  | 'conflictingFixed'
  | 'apartInsideTogether'
  | 'groupTooLarge'
  | 'tooManyApart'
  | 'impossible';

export const drawErrorMessage: Record<DrawError, string> = {
  notEnoughPlayers: 'Cada time precisa de pelo menos 1 jogador.',
  fixedOutOfRange:
    'Um time ficou de fora. Solte os jogadores fixos dele ou aumente o número de times.',
  conflictingFixed: 'Jogadores que ficam sempre juntos estão fixos em times diferentes.',
  apartInsideTogether: 'Os mesmos jogadores estão em "sempre juntos" e "sempre separados".',
  groupTooLarge: 'Um grupo "sempre juntos" é maior que o tamanho dos times.',
  tooManyApart: 'Um grupo "sempre separados" tem mais jogadores do que times.',
  impossible: 'Não deu para montar os times. Revise as restrições.',
};

export type DrawResult = { ok: true; teams: Teams } | { ok: false; error: DrawError };

/** Quantidades de times oferecidas: de 2 até o número de jogadores (RF-02.6). */
export function teamCountOptions(playerCount: number): number[] {
  const options: number[] = [];
  for (let n = MIN_TEAMS; n <= playerCount; n++) options.push(n);
  return options;
}

/** Jogadores por time oferecidos: precisam gerar pelo menos 2 times. */
export function playersPerTeamOptions(playerCount: number): number[] {
  const options: number[] = [];
  for (let n = 1; n <= Math.floor(playerCount / MIN_TEAMS); n++) options.push(n);
  return options;
}

/** Número de times resultante da configuração (RF-02.4). */
export function resolveTeamCount(playerCount: number, sizing: TeamSizing): number {
  if (sizing.by === 'teamCount') return sizing.value;
  return Math.max(MIN_TEAMS, Math.floor(playerCount / Math.max(1, sizing.value)));
}

/** Tamanhos equilibrados, do maior para o menor. Ex.: 7 jogadores em 2 times → [4, 3]. */
export function teamSizes(playerCount: number, teamCount: number): number[] {
  const base = Math.floor(playerCount / teamCount);
  const extra = playerCount % teamCount;
  return Array.from({ length: teamCount }, (_, i) => base + (i < extra ? 1 : 0));
}

/** Divisão desigual exige aviso antes de mostrar os times (RF-02.7). */
export function isUnevenSplit(teams: Teams): boolean {
  const sizes = teams.map((team) => team.length);
  return Math.max(...sizes) !== Math.min(...sizes);
}

export function teamName(index: number): string {
  return `Time ${index + 1}`;
}

/** Remove das restrições jogadores que não existem mais e grupos que ficaram com menos de 2. */
export function sanitizeConstraints(
  constraints: TeamConstraints,
  playerIds: readonly PlayerId[],
  teamCount?: number,
): TeamConstraints {
  const valid = new Set(playerIds);
  const fixed: Record<PlayerId, number> = {};
  for (const [id, team] of Object.entries(constraints.fixed)) {
    const playerId = Number(id);
    if (!valid.has(playerId)) continue;
    if (teamCount !== undefined && team >= teamCount) continue;
    fixed[playerId] = team;
  }
  const cleanGroups = (groups: PlayerId[][]) =>
    groups
      .map((group) => [...new Set(group.filter((id) => valid.has(id)))])
      .filter((group) => group.length >= 2);
  return {
    fixed,
    together: cleanGroups(constraints.together),
    apart: cleanGroups(constraints.apart),
  };
}

/** Agrupa jogadores ligados por "sempre juntos" (união de conjuntos). */
function buildGroups(playerIds: readonly PlayerId[], together: PlayerId[][]): PlayerId[][] {
  const parent = new Map<PlayerId, PlayerId>(playerIds.map((id) => [id, id]));
  const find = (id: PlayerId): PlayerId => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(id, root);
    return root;
  };
  for (const group of together) {
    for (let i = 1; i < group.length; i++) {
      if (!parent.has(group[0]) || !parent.has(group[i])) continue;
      parent.set(find(group[i]), find(group[0]));
    }
  }
  const groups = new Map<PlayerId, PlayerId[]>();
  for (const id of playerIds) {
    const root = find(id);
    groups.set(root, [...(groups.get(root) ?? []), id]);
  }
  return [...groups.values()];
}

/** Grupos, restrições e limites de tamanho já validados para montar os times. */
type DrawPlan = {
  playerIds: readonly PlayerId[];
  teamCount: number;
  groups: PlayerId[][];
  groupOf: Map<PlayerId, number>;
  /** Time fixo de cada grupo, se houver. */
  groupFixed: (number | undefined)[];
  /** Grupos que não podem dividir o mesmo time. */
  conflicts: Set<number>[];
  maxSize: number;
  minSize: number;
  allFixed: boolean;
};

/** Valida as restrições (RF-02.5) e prepara os grupos indivisíveis. */
function drawPlan(
  playerIds: readonly PlayerId[],
  teamCount: number,
  constraints: TeamConstraints,
): DrawPlan | { error: DrawError } {
  const n = playerIds.length;
  if (teamCount < MIN_TEAMS || n < teamCount) return { error: 'notEnoughPlayers' };

  const { fixed, together, apart } = sanitizeConstraints(constraints, playerIds);
  if (Object.values(fixed).some((team) => team < 0 || team >= teamCount)) {
    return { error: 'fixedOutOfRange' };
  }

  const allFixed = playerIds.every((id) => id in fixed);
  const maxSize = allFixed ? n : Math.ceil(n / teamCount);
  const minSize = allFixed ? 1 : Math.floor(n / teamCount);
  if (allFixed && new Set(Object.values(fixed)).size < teamCount) {
    return { error: 'notEnoughPlayers' };
  }

  const groups = buildGroups(playerIds, together);
  const groupOf = new Map<PlayerId, number>();
  groups.forEach((group, g) => group.forEach((id) => groupOf.set(id, g)));

  const groupFixed: (number | undefined)[] = [];
  for (const [g, group] of groups.entries()) {
    const teams = new Set(group.filter((id) => id in fixed).map((id) => fixed[id]));
    if (teams.size > 1) return { error: 'conflictingFixed' };
    groupFixed[g] = teams.size === 1 ? [...teams][0] : undefined;
    if (group.length > maxSize) return { error: 'groupTooLarge' };
  }

  const conflicts = groups.map(() => new Set<number>());
  for (const set of apart) {
    if (set.length > teamCount) return { error: 'tooManyApart' };
    const groupIds = set.map((id) => groupOf.get(id)!);
    if (new Set(groupIds).size < groupIds.length) return { error: 'apartInsideTogether' };
    for (const a of groupIds) for (const b of groupIds) if (a !== b) conflicts[a].add(b);
  }

  return {
    playerIds,
    teamCount,
    groups,
    groupOf,
    groupFixed,
    conflicts,
    maxSize,
    minSize,
    allFixed,
  };
}

/** Grupos fixos primeiro, depois os maiores. */
function byFixedThenSize(plan: DrawPlan) {
  return (a: number, b: number) =>
    Number(plan.groupFixed[b] !== undefined) - Number(plan.groupFixed[a] !== undefined) ||
    plan.groups[b].length - plan.groups[a].length;
}

/**
 * Busca com retrocesso pelas divisões válidas. `candidates` diz em que ordem tentar
 * os times de cada grupo; `onComplete` recebe cada divisão completa e devolve true
 * para parar a busca. Devolve false se o limite de passos acabou antes.
 */
function searchAssignments(
  plan: DrawPlan,
  order: readonly number[],
  candidates: (g: number, sizes: readonly number[]) => number[],
  onComplete: (teamOfGroup: readonly number[]) => boolean,
): boolean {
  const { groups, groupFixed, conflicts, teamCount, maxSize, minSize } = plan;
  const sizes = new Array<number>(teamCount).fill(0);
  const teamOfGroup = new Array<number>(groups.length).fill(-1);
  let remaining = plan.playerIds.length;
  // Limite de tentativas: evita travar a interface em combinações patológicas.
  let budget = MAX_SEARCH_STEPS;
  let exhausted = false;

  const assign = (k: number): boolean => {
    if (k === order.length) {
      return sizes.every((size) => size >= minSize) && onComplete(teamOfGroup);
    }
    if (--budget < 0) {
      exhausted = true;
      return true;
    }
    const g = order[k];
    const size = groups[g].length;
    const options = groupFixed[g] !== undefined ? [groupFixed[g]!] : candidates(g, sizes);
    for (const t of options) {
      if (sizes[t] + size > maxSize) continue;
      if ([...conflicts[g]].some((other) => teamOfGroup[other] === t)) continue;
      sizes[t] += size;
      teamOfGroup[g] = t;
      remaining -= size;
      // Poda: ainda precisa sobrar jogador para completar os times menores.
      const missing = sizes.reduce((sum, s) => sum + Math.max(0, minSize - s), 0);
      const stop = missing <= remaining && assign(k + 1);
      sizes[t] -= size;
      teamOfGroup[g] = -1;
      remaining += size;
      if (stop) return true;
    }
    return false;
  };

  assign(0);
  return !exhausted;
}

function teamsFrom(plan: DrawPlan, teamOfGroup: readonly number[]): Teams {
  const teams: Teams = Array.from({ length: plan.teamCount }, () => []);
  // Mantém a ordem original dos jogadores dentro de cada time.
  for (const id of plan.playerIds) teams[teamOfGroup[plan.groupOf.get(id)!]].push(id);
  return teams;
}

/**
 * Sorteia os times de forma aleatória respeitando as restrições (RF-02.1, RF-02.5).
 * Os times ficam equilibrados: tamanhos diferem em no máximo 1 jogador. Com todos
 * os jogadores fixos não há sorteio: os times saem como foram fixados, de qualquer
 * tamanho, desde que nenhum fique vazio (RF-02.2).
 */
export function drawTeams(
  playerIds: readonly PlayerId[],
  teamCount: number,
  constraints: TeamConstraints = EMPTY_CONSTRAINTS,
  random: Random = Math.random,
): DrawResult {
  const plan = drawPlan(playerIds, teamCount, constraints);
  if ('error' in plan) return { ok: false, error: plan.error };

  // Grupos fixos e maiores primeiro, em ordem aleatória entre iguais.
  const order = shuffle(
    plan.groups.map((_, g) => g),
    random,
  ).sort(byFixedThenSize(plan));
  const teamIndexes = Array.from({ length: teamCount }, (_, t) => t);
  let found: Teams | null = null;
  searchAssignments(
    plan,
    order,
    () => shuffle(teamIndexes, random),
    (teamOfGroup) => {
      found = teamsFrom(plan, teamOfGroup);
      return true;
    },
  );
  return found ? { ok: true, teams: found } : { ok: false, error: 'impossible' };
}

/**
 * Todas as divisões válidas (RF-02.3.4), cada uma uma vez só: times sem jogador fixo
 * são intercambiáveis, então "A,B x C,D" e "C,D x A,B" contam como a mesma divisão.
 * Devolve null se houver mais de `limit` divisões (aí o sorteio usa amostragem) e
 * o erro das restrições, se houver.
 */
export function enumerateTeams(
  playerIds: readonly PlayerId[],
  teamCount: number,
  constraints: TeamConstraints = EMPTY_CONSTRAINTS,
  limit: number,
): { ok: true; divisions: Teams[] | null } | { ok: false; error: DrawError } {
  const plan = drawPlan(playerIds, teamCount, constraints);
  if ('error' in plan) return { ok: false, error: plan.error };

  const order = plan.groups.map((_, g) => g).sort(byFixedThenSize(plan));
  const divisions: Teams[] = [];
  let overflow = false;
  const complete = searchAssignments(
    plan,
    order,
    // Times vazios ainda não têm ninguém fixo (os fixos vêm antes): basta tentar o primeiro.
    (_, sizes) => {
      const firstEmpty = sizes.indexOf(0);
      return sizes.flatMap((size, t) => (size > 0 || t === firstEmpty ? [t] : []));
    },
    (teamOfGroup) => {
      if (divisions.length >= limit) {
        overflow = true;
        return true;
      }
      divisions.push(teamsFrom(plan, teamOfGroup));
      return false;
    },
  );
  if (overflow || !complete) return { ok: true, divisions: null };
  return divisions.length === 0 ? { ok: false, error: 'impossible' } : { ok: true, divisions };
}

/** Times que não têm jogador fixo: o sorteio pode trocar a ordem deles. */
export function freeTeamIndexes(constraints: TeamConstraints, teamCount: number): number[] {
  const fixedTeams = new Set(Object.values(constraints.fixed));
  return Array.from({ length: teamCount }, (_, t) => t).filter((t) => !fixedTeams.has(t));
}

/** Chave da divisão sem depender da ordem dos times nem dos jogadores. */
export function divisionKey(teams: Teams): string {
  return teams
    .map((team) => [...team].sort((a, b) => a - b).join(','))
    .sort()
    .join('|');
}
