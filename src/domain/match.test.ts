import {
  addPlayerToMatch,
  applyAction,
  createMatch,
  matchTurn,
  needsTieBreak,
  pendingVictory,
  rememberDepartedName,
  removePlayerFromMatch,
  updateMatchSettings,
  type MatchAction,
  type MatchConfig,
  type MatchState,
} from './match';
import { DEFAULT_SCORING, totals } from './scoring';
import { DEFAULT_TURN_RULES } from './turns';

const config = (partial: Partial<MatchConfig> = {}): MatchConfig => ({
  turnUnit: 'player',
  rules: { ...DEFAULT_TURN_RULES, eliminate: true },
  scoring: { ...DEFAULT_SCORING, win: { winner: 'highest', end: { type: 'score', target: 3 } } },
  ...partial,
});

function start(partial: Partial<MatchConfig> = {}, teams: number[][] = []): MatchState {
  const result = createMatch({ config: config(partial), players: [1, 2, 3], teams });
  if (!result.ok) throw new Error(result.error);
  return result.match;
}

const run = (s: MatchState, ...actions: MatchAction[]) => actions.reduce(applyAction, s);

describe('criar partida', () => {
  it('exige times quando a vez ou o placar é por time', () => {
    expect(
      createMatch({ config: config({ turnUnit: 'team' }), players: [1, 2], teams: [] }),
    ).toEqual({
      ok: false,
      error: 'needsTeams',
    });
  });

  it('placar por time usa as chaves dos times', () => {
    const s = start({ scoring: { ...DEFAULT_SCORING, by: 'team' } }, [[1, 2], [3]]);
    expect(s.score.competitors).toEqual(['t:0', 't:1']);
  });
});

describe('sem turno (RF-03.8)', () => {
  it('ninguém tem a vez e as ações de turno não fazem nada', () => {
    const s = start({ turnUnit: 'none' });
    expect(matchTurn(s)).toEqual({ team: null, player: null });
    const after = run(
      s,
      { type: 'pass' },
      { type: 'eliminate' },
      { type: 'shuffleOrder', random: () => 0.5 },
    );
    expect(after).toBe(s);
    // O placar continua funcionando.
    expect(totals(run(s, { type: 'addPoints', key: 'p:1', delta: 2 }).score)['p:1']).toBe(2);
  });

  it('só exige times quando o placar é por time', () => {
    expect(createMatch({ config: config({ turnUnit: 'none' }), players: [1], teams: [] }).ok).toBe(
      true,
    );
    const byTeam = config({ turnUnit: 'none', scoring: { ...DEFAULT_SCORING, by: 'team' } });
    expect(createMatch({ config: byTeam, players: [1, 2], teams: [] })).toEqual({
      ok: false,
      error: 'needsTeams',
    });
    const ok = createMatch({ config: byTeam, players: [1, 2], teams: [[1], [2]] });
    if (!ok.ok) throw new Error(ok.error);
    // Quem chega ou sai não mexe nos turnos.
    const added = addPlayerToMatch(ok.match, 3, { team: 0 });
    expect(added.turns).toBe(ok.match.turns);
    expect(added.teams).toEqual([[1, 3], [2]]);
    expect(removePlayerFromMatch(added, 1).turns).toBe(ok.match.turns);
  });
});

describe('desfazer (RF-11)', () => {
  it('desfaz só a última ação (um nível)', () => {
    let s = run(start(), { type: 'addPoints', key: 'p:1', delta: 1 }, { type: 'pass' });
    expect(s.undo?.action).toBe('pass');
    s = applyAction(s, { type: 'undo' });
    expect(matchTurn(s).player).toBe(1);
    expect(totals(s.score)['p:1']).toBe(1);
    expect(s.undo).toBeNull();
    expect(applyAction(s, { type: 'undo' })).toBe(s);
  });

  it('desfaz eliminação e fim de partida', () => {
    let s = applyAction(start(), { type: 'eliminate' });
    expect(s.turns.order).toEqual([2, 3]);
    s = applyAction(s, { type: 'undo' });
    expect(s.turns.order).toEqual([1, 2, 3]);
    s = run(s, { type: 'finish' }, { type: 'undo' });
    expect(s.status).toBe('playing');
  });

  it('ação sem efeito não ocupa o desfazer', () => {
    const s = applyAction(start(), { type: 'pass' });
    const same = applyAction(s, { type: 'addPoints', key: 'p:1', delta: -1 });
    expect(same).toBe(s);
  });

  it('pular passa a vez e pode ser desfeito', () => {
    let s = applyAction(start({ rules: { ...DEFAULT_TURN_RULES, skip: true } }), { type: 'skip' });
    expect(matchTurn(s).player).toBe(2);
    expect(s.undo?.action).toBe('skip');
    s = applyAction(s, { type: 'undo' });
    expect(matchTurn(s).player).toBe(1);
  });

  it('regra desabilitada não faz nada', () => {
    const s = start();
    expect(applyAction(s, { type: 'skip' })).toBe(s);
    expect(applyAction(s, { type: 'reverse' })).toBe(s);
  });
});

describe('vitória e empate (RF-05.7, RF-05.8)', () => {
  it('pergunta ao atingir a condição e para de perguntar se o grupo continuar', () => {
    let s = applyAction(start(), { type: 'setRoundPoints', key: 'p:2', value: 3 });
    expect(pendingVictory(s)).toEqual(['p:2']);
    s = applyAction(s, { type: 'dismissVictory' });
    expect(pendingVictory(s)).toBeNull();
    s = applyAction(s, { type: 'setRoundPoints', key: 'p:1', value: 5 });
    expect(pendingVictory(s)).toEqual(['p:1']);
    s = applyAction(s, { type: 'finish' });
    expect(s.result).toEqual({ winners: ['p:1'], draw: false });
    expect(applyAction(s, { type: 'pass' })).toBe(s);
  });

  it('empate registrado como empate', () => {
    const s = run(
      start(),
      { type: 'setRoundPoints', key: 'p:1', value: 3 },
      { type: 'setRoundPoints', key: 'p:2', value: 3 },
      { type: 'finish' },
    );
    expect(s.result).toEqual({ winners: ['p:1', 'p:2'], draw: true });
  });

  it('desempate manual exige escolher um dos empatados', () => {
    let s = run(
      start({ scoring: { ...config().scoring, tie: 'manual' } }),
      { type: 'setRoundPoints', key: 'p:1', value: 3 },
      { type: 'setRoundPoints', key: 'p:2', value: 3 },
    );
    expect(needsTieBreak(s)).toEqual(['p:1', 'p:2']);
    expect(applyAction(s, { type: 'finish' }).status).toBe('playing');
    expect(applyAction(s, { type: 'finish', winners: ['p:3'] }).status).toBe('playing');
    s = applyAction(s, { type: 'finish', winners: ['p:2'] });
    expect(s.result).toEqual({ winners: ['p:2'], draw: false });
  });

  it('no desempate manual o grupo pode manter o empate ou ficar sem vencedor', () => {
    const s = run(
      start({ scoring: { ...config().scoring, tie: 'manual' } }),
      { type: 'setRoundPoints', key: 'p:1', value: 3 },
      { type: 'setRoundPoints', key: 'p:2', value: 3 },
    );
    expect(applyAction(s, { type: 'finish', tie: 'draw' }).result).toEqual({
      winners: ['p:1', 'p:2'],
      draw: true,
    });
    expect(applyAction(s, { type: 'finish', tie: 'none' }).result).toEqual({
      winners: [],
      draw: false,
    });
  });

  it('encerra sem vencedor a qualquer momento, mesmo com alguém na frente (RF-05.11)', () => {
    const s = run(start(), { type: 'setRoundPoints', key: 'p:1', value: 5 });
    const stopped = applyAction(s, { type: 'finish', stopped: true });
    expect(stopped.status).toBe('finished');
    expect(stopped.result).toEqual({ winners: [], draw: false, stopped: true });
    expect(applyAction(stopped, { type: 'undo' }).status).toBe('playing');
  });
});

describe('entrada e saída no meio (RF-01.7)', () => {
  it('quem sai fica congelado; quem chega entra com pontos; o desfazer é limpo', () => {
    let s = run(start(), { type: 'addPoints', key: 'p:2', delta: 2 }, { type: 'pass' });
    s = removePlayerFromMatch(s, 2);
    expect(s.score.frozen).toEqual(['p:2']);
    expect(totals(s.score)['p:2']).toBe(2);
    expect(matchTurn(s).player).toBe(3);
    expect(s.undo).toBeNull();
    s = addPlayerToMatch(s, 4, { points: 1 });
    expect(totals(s.score)['p:4']).toBe(1);
    expect(s.turns.order).toContain(4);
  });

  it('o estado é serializável em JSON', () => {
    const s = run(start(), { type: 'addPoints', key: 'p:1', delta: 1 }, { type: 'pass' });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('mudar a configuração durante a partida (RF-10.5)', () => {
  const base = (): MatchState => {
    const created = createMatch({
      config: {
        turnUnit: 'player',
        rules: DEFAULT_TURN_RULES,
        scoring: {
          ...DEFAULT_SCORING,
          win: { winner: 'highest', end: { type: 'score', target: 10 } },
        },
        timer: { seconds: 60, onExpire: 'alert', alert: { vibrate: true, sound: true } },
      },
      players: [1, 2],
      teams: [],
    });
    if (!created.ok) throw new Error(created.error);
    return created.match;
  };

  it('muda a meta e o timer, também no estado do desfazer', () => {
    let s = applyAction(base(), { type: 'addPoints', key: 'p:1', delta: 5 });
    s = updateMatchSettings(s, {
      end: { type: 'score', target: 5 },
      timer: { seconds: 30, onExpire: 'pass', alert: { vibrate: false, sound: true } },
    });
    expect(s.config.scoring.win.end).toEqual({ type: 'score', target: 5 });
    expect(s.config.timer?.seconds).toBe(30);
    // A nova meta já foi atingida: o app pergunta se quer encerrar.
    expect(pendingVictory(s)).toEqual(['p:1']);
    const undone = applyAction(s, { type: 'undo' });
    expect(undone.config.scoring.win.end).toEqual({ type: 'score', target: 5 });
    expect(undone.config.timer?.seconds).toBe(30);
  });

  it('muda a exibição da ordem (RF-03.9)', () => {
    const s = updateMatchSettings(base(), { orderView: 'all' });
    expect(s.config.orderView).toBe('all');
    expect(s.config.timer?.seconds).toBe(60);
  });

  it('desliga o timer com null', () => {
    const s = updateMatchSettings(base(), { timer: null });
    expect(s.config.timer).toBeUndefined();
    expect('timer' in s.config).toBe(false);
  });

  it('não muda partida encerrada', () => {
    const finished = applyAction(base(), { type: 'finish' });
    expect(updateMatchSettings(finished, { timer: null })).toBe(finished);
  });
});

describe('rememberDepartedName (RF-01.7)', () => {
  it('guarda o nome de quem jogou e ignora quem não jogou', () => {
    const s = start();
    const next = rememberDepartedName(s, 2, 'Bia');
    expect(next.departed).toEqual({ 2: 'Bia' });
    expect(rememberDepartedName(next, 2, 'Outro')).toBe(next);
    expect(rememberDepartedName(s, 9, 'Zé')).toBe(s);
  });
});
