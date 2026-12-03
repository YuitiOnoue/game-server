/**
 * Divisão de times (docs/requisitos.md, RF-02).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

export const MIN_TEAMS = 2;

/** Máximo de passos da busca de times antes de desistir. */
const MAX_SEARCH_STEPS = 200_000;

export type PlayerId = number;

/** Como o tamanho dos times é definido (RF-02.4). */
export type TeamSizing =
  | { by: 'teamCount'; value: number }
  | { by: 'playersPerTeam'; value: number };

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
  fixedOutOfRange: 'Há jogador fixo num time que não existe com essa quantidade de times.',
  conflictingFixed: 'Jogadores que ficam sempre juntos estão fixos em times diferentes.',
  apartInsideTogether: 'Os mesmos jogadores estão em "sempre juntos" e "sempre separados".',
  groupTooLarge: 'Um grupo "sempre juntos" é maior que o tamanho dos times.',
  tooManyApart: 'Um grupo "sempre separados" tem mais jogadores do que times.',
  impossible: 'Não é possível montar os times com essas restrições.',
};

export type DrawResult = { ok: true; teams: Teams } | { ok: false; error: DrawError };

/** Gerador de números aleatórios em [0, 1). Injetável para testes. */
export type Random = () => number;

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

/** Divisão desigual exige aviso antes do sorteio (RF-02.7). */
export function isUnevenSplit(playerCount: number, teamCount: number): boolean {
  return teamCount > 0 && playerCount % teamCount !== 0;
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

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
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

/**
 * Sorteia os times de forma aleatória respeitando as restrições (RF-02.1, RF-02.5).
 * Os times ficam equilibrados: tamanhos diferem em no máximo 1 jogador.
 */
export function drawTeams(
  playerIds: readonly PlayerId[],
  teamCount: number,
  constraints: TeamConstraints = EMPTY_CONSTRAINTS,
  random: Random = Math.random,
): DrawResult {
  const n = playerIds.length;
  if (teamCount < MIN_TEAMS || n < teamCount) return { ok: false, error: 'notEnoughPlayers' };

  const { fixed, together, apart } = sanitizeConstraints(constraints, playerIds);
  if (Object.values(fixed).some((team) => team < 0 || team >= teamCount)) {
    return { ok: false, error: 'fixedOutOfRange' };
  }

  const maxSize = Math.ceil(n / teamCount);
  const minSize = Math.floor(n / teamCount);

  // Grupos indivisíveis e o time fixo de cada um (se houver).
  const groups = buildGroups(playerIds, together);
  const groupOf = new Map<PlayerId, number>();
  groups.forEach((group, g) => group.forEach((id) => groupOf.set(id, g)));

  const groupFixed: (number | undefined)[] = [];
  for (const [g, group] of groups.entries()) {
    const teams = new Set(group.filter((id) => id in fixed).map((id) => fixed[id]));
    if (teams.size > 1) return { ok: false, error: 'conflictingFixed' };
    groupFixed[g] = teams.size === 1 ? [...teams][0] : undefined;
    if (group.length > maxSize) return { ok: false, error: 'groupTooLarge' };
  }

  // Grupos que não podem dividir o mesmo time.
  const conflicts = groups.map(() => new Set<number>());
  for (const set of apart) {
    if (set.length > teamCount) return { ok: false, error: 'tooManyApart' };
    const groupIds = set.map((id) => groupOf.get(id)!);
    if (new Set(groupIds).size < groupIds.length) {
      return { ok: false, error: 'apartInsideTogether' };
    }
    for (const a of groupIds) for (const b of groupIds) if (a !== b) conflicts[a].add(b);
  }

  // Busca com retrocesso: grupos fixos e maiores primeiro (ordem aleatória entre iguais).
  const order = shuffle(
    groups.map((_, g) => g),
    random,
  ).sort(
    (a, b) =>
      Number(groupFixed[b] !== undefined) - Number(groupFixed[a] !== undefined) ||
      groups[b].length - groups[a].length,
  );

  const sizes = new Array<number>(teamCount).fill(0);
  const teamOfGroup = new Array<number>(groups.length).fill(-1);
  let remaining = n;
  // Limite de tentativas: evita travar a interface em combinações patológicas.
  let budget = MAX_SEARCH_STEPS;

  const assign = (k: number): boolean => {
    if (k === order.length) return sizes.every((size) => size >= minSize);
    if (--budget < 0) return false;
    const g = order[k];
    const size = groups[g].length;
    const candidates =
      groupFixed[g] !== undefined
        ? [groupFixed[g]!]
        : shuffle(
            Array.from({ length: teamCount }, (_, t) => t),
            random,
          );
    for (const t of candidates) {
      if (sizes[t] + size > maxSize) continue;
      if ([...conflicts[g]].some((other) => teamOfGroup[other] === t)) continue;
      sizes[t] += size;
      teamOfGroup[g] = t;
      remaining -= size;
      // Poda: ainda precisa sobrar jogador para completar os times menores.
      const missing = sizes.reduce((sum, s) => sum + Math.max(0, minSize - s), 0);
      if (missing <= remaining && assign(k + 1)) return true;
      sizes[t] -= size;
      teamOfGroup[g] = -1;
      remaining += size;
    }
    return false;
  };

  if (!assign(0)) return { ok: false, error: 'impossible' };

  const teams: Teams = Array.from({ length: teamCount }, () => []);
  // Mantém a ordem original dos jogadores dentro de cada time.
  for (const id of playerIds) teams[teamOfGroup[groupOf.get(id)!]].push(id);
  return { ok: true, teams };
}

export type ManualError = 'unassigned' | 'emptyTeam';

export const manualErrorMessage: Record<ManualError, string> = {
  unassigned: 'Escolha um time para todos os jogadores.',
  emptyTeam: 'Cada time precisa de pelo menos 1 jogador.',
};

/** Monta os times definidos manualmente (RF-02.2). */
export function buildManualTeams(
  playerIds: readonly PlayerId[],
  teamCount: number,
  assignment: Record<PlayerId, number>,
): { ok: true; teams: Teams } | { ok: false; error: ManualError } {
  const teams: Teams = Array.from({ length: teamCount }, () => []);
  for (const id of playerIds) {
    const team = assignment[id];
    if (team === undefined || team < 0 || team >= teamCount) {
      return { ok: false, error: 'unassigned' };
    }
    teams[team].push(id);
  }
  if (teams.some((team) => team.length === 0)) return { ok: false, error: 'emptyTeam' };
  return { ok: true, teams };
}

/** Gerador determinístico (mulberry32) para testes reproduzíveis. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
