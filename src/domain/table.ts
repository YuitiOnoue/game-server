/** RF-21. Definições portáteis da mesa e valores exclusivos de uma partida. */
import { MAX_COUNTER_VALUE, MIN_COUNTER_VALUE, MAX_COUNTER_NAME_LENGTH } from './counters';
import { playerKey, teamKey, type ScoreKey } from './scoring';

export type Scope = 'player' | 'team' | 'table';
type Field = { id: string; name: string; scope: Scope; min: number; max: number };
export type CounterConfig = Field & {
  kind: 'counter';
  initial: number;
  step: number;
  reset: boolean;
  sum: boolean;
};
export type RoundInputConfig = Field & { kind: 'input' };
export type ComponentConfig = CounterConfig | RoundInputConfig;
export type RuleConfig = { source: string; input: string; target: string; automatic: boolean };
export type TableConfig = {
  score: boolean;
  components: ComponentConfig[];
  difference?: RuleConfig;
  eliminate?: string;
  highest?: string;
  minPlayers?: number;
};
export const emptyTable: TableConfig = { score: true, components: [] };
export type Values = Record<string, Record<ScoreKey, number>>;
export type RoundRecord = { values: Values; changes: Values; eliminated: ScoreKey[] };
export type ComponentState = {
  players: number[];
  eliminated: ScoreKey[];
  values: Values;
  start: Values;
  rounds: RoundRecord[];
};
export function field(config: TableConfig, id?: string) {
  return config.components.find((c) => c.id === id);
}
export function tableError(t: TableConfig): string | null {
  const ids = new Set<string>(),
    names = new Set<string>();
  if (
    typeof t.score !== 'boolean' ||
    !Array.isArray(t.components) ||
    (t.minPlayers !== undefined &&
      (!Number.isInteger(t.minPlayers) || t.minPlayers < 1 || t.minPlayers > 99))
  )
    return 'Mesa inválida.';
  for (const c of t.components) {
    if (
      !c ||
      typeof c.id !== 'string' ||
      !/^c[1-9][0-9]{0,8}$/.test(c.id) ||
      ids.has(c.id) ||
      !['player', 'team', 'table'].includes(c.scope) ||
      !['counter', 'input'].includes(c.kind)
    )
      return 'Componente inválido.';
    ids.add(c.id);
    if (
      typeof c.name !== 'string' ||
      !c.name.trim() ||
      c.name.length > MAX_COUNTER_NAME_LENGTH ||
      names.has(c.name.trim().toLowerCase())
    )
      return 'Use um nome diferente para cada componente.';
    names.add(c.name.trim().toLowerCase());
    if (
      !Number.isInteger(c.min) ||
      !Number.isInteger(c.max) ||
      c.min < MIN_COUNTER_VALUE ||
      c.max > MAX_COUNTER_VALUE ||
      c.min >= c.max
    )
      return 'Confira o mínimo e o máximo de ' + c.name + '.';
    if (
      c.kind === 'counter' &&
      (!Number.isInteger(c.initial) ||
        c.initial < c.min ||
        c.initial > c.max ||
        !Number.isInteger(c.step) ||
        c.step < 1 ||
        c.step > MAX_COUNTER_VALUE ||
        typeof c.reset !== 'boolean' ||
        typeof c.sum !== 'boolean')
    )
      return 'Confira o valor inicial e o passo de ' + c.name + '.';
  }
  if (t.difference !== undefined) {
    const d = t.difference;
    if (!d || typeof d.automatic !== 'boolean') return 'Regra inválida.';
    const a = field(t, d.source),
      b = field(t, d.input),
      target = field(t, d.target);
    if (
      a?.kind !== 'counter' ||
      b?.kind !== 'input' ||
      target?.kind !== 'counter' ||
      a === target ||
      a.scope !== target.scope ||
      a.scope !== b.scope ||
      target.reset
    )
      return 'Escolha dois contadores diferentes e um resultado do mesmo grupo. O destino deve acumular valores.';
  }
  for (const id of [t.eliminate, t.highest]) {
    if (id === undefined) continue;
    const c = field(t, id);
    if (t.score || c?.kind !== 'counter' || c.reset || c.scope !== 'player')
      return 'Escolha um contador acumulado por jogador, sem placar.';
    if (id === t.eliminate && (c.min > 0 || c.initial <= 0))
      return 'Para eliminar ao zerar, o contador deve começar positivo e permitir zero.';
  }
  return null;
}
export function validTable(t: unknown): t is TableConfig {
  return !!t && typeof t === 'object' && !tableError(t as TableConfig);
}
export function removeComponent(t: TableConfig, id: string): TableConfig {
  const d = t.difference;
  return {
    ...t,
    components: t.components.filter((c) => c.id !== id),
    difference: d && [d.input, d.target, d.source].includes(id) ? undefined : d,
    highest: t.highest === id ? undefined : t.highest,
    eliminate: t.eliminate === id ? undefined : t.eliminate,
  };
}
export function owners(scope: Scope, state: ComponentState, teams: number): string[] {
  if (scope === 'table') return ['table'];
  if (scope === 'team') {
    return Array.from({ length: teams }, (_, i) => teamKey(i)).filter(
      (key) => !state.eliminated.includes(key),
    );
  }
  return state.players.map(playerKey).filter((k) => !state.eliminated.includes(k));
}
export function createTable(
  t: TableConfig,
  players: readonly number[],
  teams: number,
): ComponentState {
  const state: ComponentState = {
    players: [...players],
    eliminated: [],
    values: {},
    start: {},
    rounds: [],
  };
  for (const c of t.components)
    if (c.kind === 'counter')
      state.values[c.id] = Object.fromEntries(
        owners(c.scope, state, teams).map((k) => [k, c.initial]),
      );
  state.start = state.values;
  return state;
}
export function joinTable(t: TableConfig, s: ComponentState, id: number): ComponentState {
  if (s.players.includes(id)) return s;
  const key = playerKey(id);
  const add = (values: Values) => {
    const next = { ...values };
    for (const c of t.components)
      if (c.kind === 'counter' && c.scope === 'player' && values[c.id][key] === undefined)
        next[c.id] = { ...values[c.id], [key]: c.initial };
    return next;
  };
  return { ...s, players: [...s.players, id], values: add(s.values), start: add(s.start) };
}
const clamp = (c: Field, v: number) => Math.max(c.min, Math.min(c.max, v));
export function stepCounter(
  t: TableConfig,
  s: ComponentState,
  id: string,
  key: string,
  dir: 1 | -1,
  teams: number,
) {
  const c = field(t, id);
  if (c?.kind !== 'counter' || !owners(c.scope, s, teams).includes(key)) return s;
  const row = s.values[id],
    value = clamp(c, row[key] + dir * c.step);
  if (row[key] === value) return s;
  return { ...s, values: { ...s.values, [id]: { ...row, [key]: value } } };
}
export function roundInputs(t: TableConfig) {
  return t.components.filter(
    (c): c is RoundInputConfig =>
      c.kind === 'input' && (c.id !== t.difference?.input || t.difference.automatic),
  );
}
/** RF-21. Uma prévia e uma confirmação usam a mesma apuração, sem gravar rascunhos. */
export function settleTable(
  t: TableConfig,
  s: ComponentState,
  teams: number,
  inputs: Values = {},
): ComponentState | null {
  const values: Values = {},
    changes: Values = {},
    next: Values = { ...s.values };
  for (const c of roundInputs(t)) {
    values[c.id] = {};
    for (const k of owners(c.scope, s, teams)) {
      const v = inputs[c.id]?.[k];
      if (!Number.isInteger(v) || v < c.min || v > c.max) return null;
      values[c.id][k] = v;
    }
  }
  const d = t.difference;
  for (const c of t.components) {
    if (c.kind !== 'counter') continue;
    values[c.id] = {};
    changes[c.id] = {};
    next[c.id] = { ...s.values[c.id] };
    for (const k of owners(c.scope, s, teams)) {
      const penalty =
        d?.automatic && d.target === c.id
          ? Math.abs(s.values[d.source][k] - values[d.input][k])
          : 0;
      const v = clamp(c, s.values[c.id][k] - penalty);
      values[c.id][k] = v;
      changes[c.id][k] = v - s.start[c.id][k];
      next[c.id][k] = c.reset ? c.initial : v;
    }
  }
  const life = t.eliminate;
  const eliminated = life ? owners('player', s, teams).filter((k) => next[life][k] <= 0) : [];
  return {
    ...s,
    values: next,
    start: next,
    eliminated: [...s.eliminated, ...eliminated],
    rounds: [...s.rounds, { values, changes, eliminated }],
  };
}
/** null significa que ainda não há desfecho. Uma lista vazia encerra sem vencedor. */
export function tableWinners(
  t: TableConfig,
  s: ComponentState,
  automatic = false,
): ScoreKey[] | null {
  const keys = owners('player', s, 0);
  const lastRound = s.rounds.at(-1);
  if (t.eliminate && lastRound && keys.length <= 1) {
    if (keys.length === 1) return keys;
    const eliminated = lastRound.eliminated;
    const playersAtClose = Object.keys(lastRound.values[t.eliminate] ?? {});
    const lostTogether = eliminated.length > 0 && eliminated.length === playersAtClose.length;
    if (lostTogether) return eliminated.length > 1 ? eliminated : [];
  }
  if (automatic) return null;
  if (!t.highest) return [];
  const row = s.values[t.highest];
  const max = Math.max(...keys.map((k) => row[k]));
  return keys.filter((k) => row[k] === max);
}

export const cardExample: TableConfig = {
  score: false,
  minPlayers: 2,
  components: [
    {
      kind: 'counter',
      id: 'c1',
      name: 'Vidas',
      scope: 'player',
      initial: 5,
      step: 1,
      min: MIN_COUNTER_VALUE,
      max: MAX_COUNTER_VALUE,
      sum: false,
      reset: false,
    },
    {
      kind: 'counter',
      id: 'c2',
      name: 'Aposta',
      scope: 'player',
      initial: 0,
      step: 1,
      min: 0,
      max: 99,
      sum: true,
      reset: true,
    },
    { kind: 'input', id: 'c3', name: 'Vazas realizadas', scope: 'player', min: 0, max: 99 },
  ],
  highest: 'c1',
  difference: { source: 'c2', target: 'c1', input: 'c3', automatic: true },
};
