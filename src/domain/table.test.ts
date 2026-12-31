import {
  addPlayerToMatch,
  applyAction,
  createMatch,
  matchParticipantIds,
  pendingVictory,
  removePlayerFromMatch,
  returnPlayerToMatch,
  updateMatchSettings,
  type MatchState,
} from './match';
import { formFromConfig, configFromForm, formError } from './match-form';
import { matchHistoryEntry } from './history';
import { mapMatchPlayers } from './session-transfer';
import { playedMatch } from './player-stats';
import { rankedGames } from './ranking';
import { buildSessionSummary } from './summary';
import {
  DEFAULT_MATCH_CONFIG,
  DEFAULT_PRESET_CONFIG,
  encodePresetShare,
  decodePresetShare,
  TABLE_QR_PREFIX,
} from './preset';
import { cardExample, removeComponent, settleTable, validTable, type TableConfig } from './table';

const setup = (table: TableConfig = cardExample, teams: number[][] = []) => {
  const r = createMatch({
    players: [1, 2],
    teams,
    config: { ...DEFAULT_MATCH_CONFIG, turnUnit: 'none', table },
  });
  if (!r.ok) throw new Error(r.error);
  return r.match;
};
const step = (s: MatchState, id: string, key = 'p:1', direction: 1 | -1 = 1) =>
  applyAction(s, { type: 'counter', id, key, direction });
const close = (s: MatchState, a = 0, b = 0) =>
  applyAction(s, { type: 'closeRound', inputs: { c3: { 'p:1': a, 'p:2': b } } });
describe('Mesa configurável (RF-21)', () => {
  it('aplica ajustes, penalidade e restauração em um único passo de desfazer', () => {
    const base = setup();
    const bet = step(step(step(base, 'c2'), 'c2'), 'c1', 'p:1', -1);
    expect(close(bet, 100)).toBe(bet);
    expect(applyAction(bet, { type: 'closeRound' })).toBe(bet);
    const round = close(bet, 1, 3);
    expect(round.table?.values).toEqual({ c1: { 'p:1': 3, 'p:2': 2 }, c2: { 'p:1': 0, 'p:2': 0 } });
    expect(round.table?.rounds[0].changes.c1).toEqual({ 'p:1': -2, 'p:2': -3 });
    expect(round.table?.rounds[0].values.c2['p:1']).toBe(2);
    expect(applyAction(round, { type: 'undo' })).toEqual({ ...bet, undo: null });
    expect(base.table?.values.c1['p:1']).toBe(5);
    const manual = updateMatchSettings(bet, { automatic: false });
    expect(applyAction(manual, { type: 'closeRound' }).table?.values.c1['p:1']).toBe(4);
    expect(applyAction(manual, { type: 'undo' }).config.table?.difference?.automatic).toBe(false);
  });
  it('RF-21.3: prévia respeita o limite do destino e não altera a mesa', () => {
    const table: TableConfig = {
      ...cardExample,
      components: cardExample.components.map((c) => (c.id === 'c1' ? { ...c, min: 4 } : c)),
    };
    const original = setup(table).table!;
    const inputs = { c3: { 'p:1': 9, 'p:2': 0 } };
    const preview = settleTable(table, original, 0, inputs)!;
    expect(preview.values.c1).toEqual({ 'p:1': 4, 'p:2': 5 });
    expect(original.values.c1).toEqual({ 'p:1': 5, 'p:2': 5 });
    expect(original.rounds).toHaveLength(0);
    expect(settleTable(table, original, 0, { c3: { 'p:1': 100, 'p:2': 0 } })).toBeNull();
  });
  it('mantém negativas no manual, oferece vitória e registra eliminação simultânea como empate', () => {
    const manual = close(setup(), 7);
    expect(manual.table?.values.c1['p:1']).toBe(-2);
    expect(pendingVictory(manual)).toBeNull();
    const game = setup({ ...cardExample, eliminate: 'c1' });
    const end = close(game, 5, 0);
    expect(pendingVictory(end)).toEqual(['p:2']);
    expect(step(end, 'c2')).toBe(end);
    expect(applyAction(close(game, 5, 6), { type: 'finish' }).result).toEqual({
      draw: true,
      winners: ['p:1', 'p:2'],
    });
  });
  it('avisa que a mesa ficou sem vencedor mesmo após dispensar a sugestão anterior', () => {
    const game = setup({ ...cardExample, eliminate: 'c1' });
    const one = close(game, 5, 0);
    const continued = applyAction(one, { type: 'dismissVictory' });
    const none = close(continued, 0, 5);
    expect(pendingVictory(none)).toEqual([]);
    expect(applyAction(none, { type: 'finish' }).result).toEqual({ winners: [], draw: false });
    expect(applyAction(none, { type: 'undo' }).table).toEqual(continued.table);
  });
  it.each(['player', 'team', 'teamRotation'] as const)(
    'elimina da vez e da apuração no modo %s, com um só desfazer',
    (turnUnit) => {
      const r = createMatch({
        players: [1, 2],
        teams: [[1], [2]],
        config: {
          ...DEFAULT_MATCH_CONFIG,
          turnUnit,
          rules: { ...DEFAULT_MATCH_CONFIG.rules, eliminate: true },
          table: cardExample,
        },
      });
      if (!r.ok) throw new Error(r.error);
      const eliminated = applyAction(r.match, { type: 'eliminate' });
      expect(eliminated.table?.eliminated).toContain('p:1');
      if (turnUnit === 'team') expect(eliminated.table?.eliminated).toContain('t:0');
      expect(step(eliminated, 'c2')).toBe(eliminated);
      expect(
        applyAction(eliminated, { type: 'closeRound', inputs: { c3: { 'p:2': 0 } } }).table?.rounds,
      ).toHaveLength(1);
      expect(applyAction(eliminated, { type: 'undo' })).toEqual(r.match);
    },
  );
  it('separa moedas de times e reserva da mesa sem compartilhar valores entre partidas', () => {
    const coin = {
      kind: 'counter',
      name: 'Moedas',
      id: 'c1',
      scope: 'team',
      min: 0,
      max: 10,
      initial: 4,
      step: 3,
      reset: false,
      sum: true,
    } as const;
    const t: TableConfig = {
      score: true,
      components: [coin, { ...coin, name: 'Banco', id: 'c2', scope: 'table' }],
    };
    const s = setup(t, [[1], [2]]);
    const round = applyAction(step(step(s, 'c1', 't:0'), 'c2', 'table', -1), {
      type: 'closeRound',
    });
    expect(round.table?.values).toEqual({ c1: { 't:0': 7, 't:1': 4 }, c2: { table: 1 } });
    expect(s.table?.values.c2.table).toBe(4);
    expect(step(s, 'c1', 'p:1')).toBe(s);
    expect(round.score.rounds).toHaveLength(2);
  });
  it('preserva as rodadas de quem saiu e remapeia jogadores e desfazer quando muda o host', () => {
    const state = addPlayerToMatch(removePlayerFromMatch(close(setup(), 1), 1, 'Ana'), 3);
    expect(state.table?.players).toEqual([2, 3]);
    expect(state.table?.values.c1['p:3']).toBe(5);
    const moved = mapMatchPlayers(step(state, 'c2', 'p:3'), (id) => id + 10);
    expect(moved.table?.rounds[0].values.c1['p:11']).toBe(4);
    expect(moved.undo?.previous.table?.players).toEqual([12, 13]);
  });
  it('mantém no histórico e fora do ranking e resumo quando não há placar', () => {
    const state = applyAction(close(setup(), 2, 1), { type: 'finish' });
    expect(state.score.competitors).toEqual([]);
    const entry = { state, gameName: 'Cartas' };
    const names = { 1: 'Ana', 2: 'Bia' };
    expect(rankedGames([{ kind: 'match', ...entry }])).toEqual([]);
    expect(buildSessionSummary([state], names).matches).toEqual([]);
    const h = matchHistoryEntry({ sessionId: 1, id: 3, at: new Date() }, entry, names);
    expect(h.result).toBe('Bia venceu');
    expect(h.details[0]).toContain('Bia 4');
  });
  it('RF-21.5 · mantém no histórico os contadores do time eliminado', () => {
    const table: TableConfig = {
      score: false,
      components: [
        {
          id: 'c1',
          name: 'Moedas',
          kind: 'counter',
          scope: 'team',
          min: 0,
          max: 10,
          initial: 3,
          step: 1,
          reset: false,
          sum: true,
        },
      ],
    };
    const created = createMatch({
      players: [1, 2],
      teams: [[1], [2]],
      config: {
        ...DEFAULT_MATCH_CONFIG,
        turnUnit: 'team',
        rules: { ...DEFAULT_MATCH_CONFIG.rules, eliminate: true },
        table,
      },
    });
    if (!created.ok) throw new Error(created.error);
    const state = applyAction(step(created.match, 'c1', 't:0'), { type: 'eliminate' });
    expect(state.table?.eliminated).toContain('t:0');
    const h = matchHistoryEntry(
      { sessionId: 1, id: 3, at: new Date() },
      { state, gameName: 'Cartas' },
      { 1: 'Ana', 2: 'Bia' },
    );
    expect(h.details[0]).toBe('Moedas: Time 1 4 · Time 2 3');
  });
  it('RF-01.7 · mantém no histórico e nas estatísticas quem saiu de uma mesa sem placar', () => {
    const played = close(step(setup(), 'c1'), 0, 1);
    const left = addPlayerToMatch(removePlayerFromMatch(played, 1, 'Ana'), 3);
    const state = applyAction(left, { type: 'finish' });
    const h = matchHistoryEntry(
      { sessionId: 1, id: 3, at: new Date() },
      { state, gameName: 'Cartas' },
      { 2: 'Bia', 3: 'Caio' },
    );
    expect(h.result).toBe('Caio venceu');
    expect(h.details[0]).toBe('Vidas: 1º Caio 5 · 2º Bia 4 · Ana 6 (saiu)');
    expect(h.participants).toEqual(['Bia', 'Caio', 'Ana']);
    expect(playedMatch(state, 'Cartas')?.participants).toEqual([2, 3, 1]);
    const back = returnPlayerToMatch(left, 1);
    expect(matchParticipantIds(back)).toEqual([2, 3, 1]);
  });
  it('reabre o formulário, recusa mesa vazia e referências quebradas e preserva o QR', () => {
    const match = setup().config;
    const form = formFromConfig(match, 'list');
    expect(configFromForm(form).table).toEqual(cardExample);
    expect(formError({ ...form, table: { score: false, components: [] } })).toBeTruthy();
    const t = removeComponent(cardExample, 'c1');
    expect(t.difference).toBeUndefined();
    expect(t.highest).toBeUndefined();
    expect(validTable({ ...t, difference: cardExample.difference })).toBe(false);
    const qr = encodePresetShare('Cartas', { ...DEFAULT_PRESET_CONFIG, match });
    expect(
      decodePresetShare(
        encodePresetShare('Vazia', {
          ...DEFAULT_PRESET_CONFIG,
          match: { ...match, table: { score: false, components: [] } },
        }),
      ),
    ).toBeNull();
    expect(qr.startsWith(TABLE_QR_PREFIX)).toBe(true);
    expect(decodePresetShare(qr)?.config.match.table).toEqual(cardExample);
    expect(decodePresetShare(qr.replace('"target":"c1"', '"target":"c9"'))).toBeNull();
  });
});
