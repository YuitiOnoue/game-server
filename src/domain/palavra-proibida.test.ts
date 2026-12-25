import { applyAction, createMatch, removePlayerFromMatch, type MatchState } from './match';
import {
  beginForbiddenTurn,
  canPlayForbidden,
  confirmForbiddenTurn,
  correctForbiddenWord,
  DEFAULT_FORBIDDEN_CONFIG,
  DEFAULT_MIME_CONFIG,
  endForbiddenTurn,
  forbiddenAlert,
  forbiddenMatchConfig,
  forbiddenTurnPoints,
  isFinalForbiddenTurn,
  isSolo,
  markForbiddenWord,
  missingGuesser,
  othersSeeWord,
  pauseForbiddenTurn,
  removeForbiddenPlayer,
  soloForbiddenBank,
  drawGroupForbidden,
  needsGroupForbidden,
  type ForbiddenConfig,
  type WordOutcome,
} from './palavra-proibida';
import { totals } from './scoring';
import { currentTurn } from './turns';

const word = (text: string) => ({ text, forbidden: ['x'] });

function start(config: Partial<ForbiddenConfig> = {}): MatchState {
  const full = { ...DEFAULT_FORBIDDEN_CONFIG, ...config };
  const created = createMatch({
    config: forbiddenMatchConfig(full),
    players: [1, 2, 3, 4],
    teams: [
      [1, 2],
      [3, 4],
    ],
    proibida: { config: full, turn: null },
  });
  if (!created.ok) throw new Error(created.error);
  return created.match;
}

/** Joga uma vez com estes resultados, até a conferência. */
function play(state: MatchState, outcomes: WordOutcome[]): MatchState {
  let next = beginForbiddenTurn(state, word('p0'));
  outcomes.forEach((outcome, i) => {
    next = markForbiddenWord(next, outcome, word(`p${i + 1}`), 1000);
  });
  return endForbiddenTurn(next);
}

describe('Palavra proibida (PRO)', () => {
  it('exige 2 times com 2 jogadores cada (PRO-01.1)', () => {
    expect(canPlayForbidden([[1, 2], [3, 4], []])).toBe(true);
    expect(canPlayForbidden([[1, 2], [3]])).toBe(false);
    expect(canPlayForbidden([[1, 2]])).toBe(false);
  });

  it('conta acertos e tira os pontos escolhidos por palavra proibida (PRO-04.3)', () => {
    const outcomes: WordOutcome[] = ['hit', 'hit', 'skipped', 'foul'];
    const points = (config?: Partial<ForbiddenConfig>) =>
      forbiddenTurnPoints(play(start(config), outcomes).proibida!);
    expect(points()).toBe(2);
    expect(points({ penalty: 1 })).toBe(1);
    expect(points({ penalty: 3 })).toBe(-1);
    // Partidas salvas antes da escolha dos pontos.
    expect(points({ penalty: true })).toBe(1);
    expect(points({ penalty: false })).toBe(2);
  });

  it('o alerta e a palavra escondida valem só na Palavra proibida online (PRO-01.9)', () => {
    const quiet = { vibrate: false, sound: false };
    const loud = { vibrate: true, sound: true };
    const config = { ...DEFAULT_FORBIDDEN_CONFIG, hideFromOthers: true };
    const game = { config, turn: null };
    expect(forbiddenAlert(game)).toEqual(quiet);
    expect(forbiddenAlert({ ...game, config: { ...config, alert: loud } })).toEqual(loud);
    expect(forbiddenAlert({ ...game, oneDevice: true })).toEqual(loud);
    expect(forbiddenAlert({ config: DEFAULT_MIME_CONFIG, turn: null })).toEqual(loud);
    expect(othersSeeWord(game)).toBe(false);
    expect(othersSeeWord({ ...game, oneDevice: true })).toBe(true);
    expect(othersSeeWord({ config: DEFAULT_FORBIDDEN_CONFIG, turn: null })).toBe(true);
  });

  it('a palavra da tela entra na conferência e pode virar acerto (PRO-04.1, PRO-04.2)', () => {
    const over = play(start(), ['hit']);
    expect(over.proibida!.turn!.results).toEqual([
      { text: 'p0', outcome: 'hit' },
      { text: 'p1', outcome: 'skipped' },
    ]);
    expect(forbiddenTurnPoints(correctForbiddenWord(over, 1, 'hit').proibida!)).toBe(2);
    // Com o tempo esgotado, não entram palavras novas.
    expect(markForbiddenWord(over, 'hit', word('z'), 1)).toBe(over);
  });

  it('confirma os pontos, alterna os times e roda quem descreve (PRO-02.1, PRO-04.4)', () => {
    let state = confirmForbiddenTurn(play(start({ penalty: 1 }), ['hit', 'hit']));
    expect(totals(state.score)).toEqual({ 't:0': 2, 't:1': 0 });
    expect(currentTurn(state.turns)).toEqual({ team: 1, player: 3 });
    expect(state.score.rounds).toHaveLength(1);
    state = confirmForbiddenTurn(play(state, ['foul']));
    expect(totals(state.score)).toEqual({ 't:0': 2, 't:1': -1 });
    expect(state.score.rounds).toHaveLength(2);
    expect(currentTurn(state.turns)).toEqual({ team: 0, player: 2 });
  });

  it('desfazer volta para a conferência, com as palavras (PRO-05.2)', () => {
    const checking = play(start(), ['hit']);
    const undone = applyAction(confirmForbiddenTurn(checking), { type: 'undo' });
    expect(undone.proibida).toEqual(checking.proibida);
    expect(totals(undone.score)).toEqual({ 't:0': 0, 't:1': 0 });
  });

  it('a vez nova apaga o desfazer (PRO-05.2)', () => {
    const passed = confirmForbiddenTurn(play(start(), ['hit']));
    expect(passed.undo).not.toBeNull();
    expect(beginForbiddenTurn(passed, word('a')).undo).toBeNull();
  });

  it('encerra sozinha na última vez da última rodada, e o desfazer reabre (PRO-05.1)', () => {
    const first = confirmForbiddenTurn(play(start({ rounds: 1 }), ['hit']));
    expect(first.status).toBe('playing');
    const last = play(first, []);
    expect(isFinalForbiddenTurn(last)).toBe(true);
    const finished = confirmForbiddenTurn(last);
    expect(finished.status).toBe('finished');
    expect(finished.result).toEqual({ winners: ['t:0'], draw: false });
    const reopened = applyAction(finished, { type: 'undo' });
    expect(reopened.status).toBe('playing');
    expect(reopened.proibida!.turn!.over).toBe(true);
  });

  it('guarda o tempo ao pausar (PRO-03.6)', () => {
    const state = beginForbiddenTurn(start(), word('a'));
    expect(pauseForbiddenTurn(state, 1234).proibida!.turn!.leftMs).toBe(1234);
  });

  it('se quem descreve sai da sessão, a vez recomeça com o próximo do time (PRO-05.3)', () => {
    const state = beginForbiddenTurn(start(), word('a'));
    const without = removePlayerFromMatch(state, 1, 'Ana');
    expect(without.proibida!.turn).toBeNull();
    expect(currentTurn(without.turns)).toEqual({ team: 0, player: 2 });
    // Sair alguém que não descreve não interrompe a vez.
    expect(removePlayerFromMatch(state, 4, 'Duda').proibida!.turn).not.toBeNull();
  });

  it('quem sai durante a conferência não apaga a vez já jogada (PRO-05.3)', () => {
    const without = removePlayerFromMatch(play(start(), ['hit']), 1, 'Ana');
    const next = confirmForbiddenTurn(without);
    expect(totals(next.score)).toEqual({ 't:0': 1, 't:1': 0 });
    expect(currentTurn(next.turns).player).toBe(3);
  });

  it('time que acaba no meio da rodada não tira a vez dos outros (PRO-02.1)', () => {
    const config = { ...DEFAULT_FORBIDDEN_CONFIG, rounds: 1 };
    const created = createMatch({
      config: forbiddenMatchConfig(config),
      players: [1, 2, 3, 4, 5, 6],
      teams: [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
      proibida: { config, turn: null },
    });
    if (!created.ok) throw new Error(created.error);
    let state = confirmForbiddenTurn(play(created.match, ['hit']));
    state = removePlayerFromMatch(removePlayerFromMatch(state, 1, 'Ana'), 2, 'Bia');
    state = confirmForbiddenTurn(play(state, ['hit']));
    expect(state.status).toBe('playing');
    expect(currentTurn(state.turns)).toEqual({ team: 2, player: 5 });
    expect(confirmForbiddenTurn(play(state, ['hit'])).status).toBe('finished');
  });

  it('sem próxima palavra, a vez vai para a conferência com o que já valeu (PRO-04.1)', () => {
    const state = markForbiddenWord(beginForbiddenTurn(start(), word('p0')), 'hit', null, 5000);
    expect(state.proibida!.turn).toMatchObject({
      over: true,
      leftMs: 5000,
      results: [{ text: 'p0', outcome: 'hit' }],
    });
  });
});

describe('Mímica (MIM)', () => {
  const mime = (options: Partial<(typeof DEFAULT_MIME_CONFIG)['mime']> = {}, rounds = 1) =>
    start({ ...DEFAULT_MIME_CONFIG, rounds, mime: { ...DEFAULT_MIME_CONFIG.mime, ...options } });

  it('com várias palavras, o acerto traz a próxima (MIM-01.4)', () => {
    const state = markForbiddenWord(
      beginForbiddenTurn(mime(), word('p0')),
      'hit',
      word('p1'),
      9000,
    );
    expect(state.proibida!.turn).toMatchObject({ over: false, word: word('p1') });
  });

  it('com uma palavra só, o acerto encerra a vez e pular não (MIM-01.4)', () => {
    let state = beginForbiddenTurn(mime({ oneWord: true }), word('p0'));
    state = markForbiddenWord(state, 'skipped', word('p1'), 9000);
    expect(state.proibida!.turn!.over).toBe(false);
    state = markForbiddenWord(state, 'hit', null, 8000);
    expect(state.proibida!.turn).toMatchObject({ over: true, endedByHit: true, leftMs: 8000 });
    expect(forbiddenTurnPoints(state.proibida!)).toBe(1);
    // A conferência continua podendo tirar o acerto (MIM-03).
    expect(forbiddenTurnPoints(correctForbiddenWord(state, 1, 'skipped').proibida!)).toBe(0);
  });

  it('por pontos, acaba no fim da rodada em que um time chega à meta (MIM-01.5)', () => {
    let state = play(mime({ target: 2 }), ['hit', 'hit']);
    // O time 1 chegou à meta, mas o time 2 ainda joga nesta rodada.
    expect(isFinalForbiddenTurn(state)).toBe(false);
    state = play(confirmForbiddenTurn(state), ['hit', 'hit', 'hit']);
    expect(isFinalForbiddenTurn(state)).toBe(true);
    const end = confirmForbiddenTurn(state);
    expect(end).toMatchObject({ status: 'finished', result: { winners: ['t:1'], draw: false } });
  });

  it('por pontos, segue para outra rodada enquanto ninguém chega à meta (MIM-01.5)', () => {
    let state = confirmForbiddenTurn(play(mime({ target: 2 }), ['hit']));
    state = play(state, ['hit']);
    expect(isFinalForbiddenTurn(state)).toBe(false);
    state = confirmForbiddenTurn(state);
    expect(state.status).toBe('playing');
    // A correção na conferência também conta para a meta.
    state = play(confirmForbiddenTurn(play(state, ['skipped'])), ['skipped']);
    expect(isFinalForbiddenTurn(state)).toBe(false);
    expect(isFinalForbiddenTurn(correctForbiddenWord(state, 0, 'hit'))).toBe(true);
  });
});

describe('Palavra proibida sem times (PRO-07)', () => {
  const [ANA, BIA, CAIO] = [1, 2, 3];
  const startSolo = (config: Partial<ForbiddenConfig> = {}): MatchState => {
    const full = { ...DEFAULT_FORBIDDEN_CONFIG, rounds: 1, solo: true, ...config };
    const created = createMatch({
      config: forbiddenMatchConfig(full, true),
      players: [ANA, BIA, CAIO],
      teams: [],
      proibida: { config: full, turn: null },
    });
    if (!created.ok) throw new Error(created.error);
    return created.match;
  };
  /** Quem tem a vez descreve; cada item é quem acertou, ou `null` para uma palavra pulada. */
  const playSolo = (state: MatchState, by: (number | null)[]) => {
    let next = beginForbiddenTurn(state, word('p0'));
    by.forEach((id, i) => {
      next = markForbiddenWord(
        next,
        id === null ? 'skipped' : 'hit',
        word(`p${i + 1}`),
        1000,
        id ?? undefined,
      );
    });
    return endForbiddenTurn(next);
  };

  it('só vale na Partida online da Palavra proibida', () => {
    const config = { ...DEFAULT_FORBIDDEN_CONFIG, solo: true };
    expect(isSolo({ config })).toBe(true);
    expect(isSolo({ config, oneDevice: true })).toBe(false);
    expect(isSolo({ config: { ...DEFAULT_MIME_CONFIG, solo: true } })).toBe(true);
  });

  it('dá 1 ponto a quem acertou e 1 a quem descreveu, e todos descrevem na rodada', () => {
    let state = confirmForbiddenTurn(playSolo(startSolo(), [BIA, CAIO, BIA, null]));
    expect(totals(state.score)).toEqual({ 'p:1': 3, 'p:2': 2, 'p:3': 1 });
    expect(currentTurn(state.turns).player).toBe(BIA);
    state = confirmForbiddenTurn(playSolo(state, [CAIO]));
    const last = playSolo(state, []);
    expect(isFinalForbiddenTurn(last)).toBe(true);
    const end = confirmForbiddenTurn(last);
    expect(end.result).toEqual({ winners: ['p:1', 'p:2'], draw: true });
    // Desfazer devolve os pontos dos dois e reabre a conferência.
    const undone = applyAction(end, { type: 'undo' });
    expect(undone.proibida).toEqual(last.proibida);
    expect(totals(undone.score)).toEqual(totals(state.score));
  });

  it('o acerto precisa de alguém que esteja adivinhando', () => {
    const state = beginForbiddenTurn(startSolo(), word('a'));
    for (const by of [undefined, ANA, 9]) {
      expect(markForbiddenWord(state, 'hit', word('b'), 1, by)).toBe(state);
    }
  });

  it('na conferência, troca quem acertou, e a proibida pesa em quem descreveu (PRO-07.4)', () => {
    const over = playSolo(startSolo({ penalty: 2 }), [BIA, CAIO]);
    let fixed = correctForbiddenWord(correctForbiddenWord(over, 0, 'foul'), 1, 'hit', BIA);
    expect(forbiddenTurnPoints(fixed.proibida!)).toBe(-1);
    expect(totals(confirmForbiddenTurn(fixed).score)).toEqual({ 'p:1': -1, 'p:2': 1, 'p:3': 0 });
    // Um acerto novo espera o nome antes de valer.
    fixed = correctForbiddenWord(fixed, 2, 'hit');
    expect(missingGuesser(fixed.proibida!)).toBe(true);
    expect(confirmForbiddenTurn(fixed)).toBe(fixed);
    fixed = correctForbiddenWord(fixed, 2, 'hit', CAIO);
    expect(missingGuesser(fixed.proibida!)).toBe(false);
    expect(correctForbiddenWord(fixed, 2, 'hit', ANA)).toBe(fixed);
  });

  it('na Mímica por pontos, o acerto também conta para a meta de quem adivinhou (MIM-06.3)', () => {
    const mime = { oneWord: true, target: 2 };
    const start = (outcomes: (number | null)[]) =>
      outcomes.reduce<MatchState>(
        (state, by) => {
          const turn = beginForbiddenTurn(state, word('a'));
          return confirmForbiddenTurn(
            by === null ? endForbiddenTurn(turn) : markForbiddenWord(turn, 'hit', null, 9000, by),
          );
        },
        startSolo({ mime, rounds: 3 }),
      );
    // Bia acertou uma antes; na última vez da rodada, Bia chega à meta só por adivinhar.
    const last = beginForbiddenTurn(start([BIA, null]), word('b'));
    expect(isFinalForbiddenTurn(last)).toBe(false);
    const hit = markForbiddenWord(last, 'hit', null, 9000, BIA);
    expect(hit.proibida!.turn).toMatchObject({ over: true, endedByHit: true });
    expect(isFinalForbiddenTurn(hit)).toBe(true);
    const end = confirmForbiddenTurn(hit);
    expect(end.status).toBe('finished');
    expect(end.result?.winners).toEqual(['p:2']);
    expect(totals(end.score)).toEqual({ 'p:1': 1, 'p:2': 2, 'p:3': 1 });

    // Antes da última vez da rodada, a meta não encerra a partida.
    const middle = start([BIA, CAIO]);
    expect(totals(middle.score)['p:2']).toBe(2);
    expect(middle.status).toBe('playing');
  });

  it('ninguém descreve a palavra que escreveu (PRO-07.5)', () => {
    const state = startSolo();
    const bank = soloForbiddenBank([
      { playerId: ANA, ...word('de Ana') },
      { playerId: BIA, ...word('de Bia') },
    ]);
    const withBank = { ...state, proibida: { ...state.proibida!, bank } };
    const drawn = drawGroupForbidden(withBank, () => 0)!;
    expect(drawn.word.text).toBe('de Bia');
    expect(drawGroupForbidden(drawn.state, () => 0)).toBeNull();
    expect(needsGroupForbidden(drawn.state)).toBe(true);
  });

  it('se quem descreve sai, a vez acaba e a rodada fecha no lugar certo (PRO-07.6)', () => {
    const middle = beginForbiddenTurn(startSolo({ rounds: 2 }), word('a'));
    const next = removeForbiddenPlayer(middle, ANA, 'Ana');
    expect(next.proibida!.turn).toBeNull();
    expect(currentTurn(next.turns).player).toBe(BIA);
    expect(next.score.rounds).toHaveLength(1);

    // Na conferência, os pontos da vez já valem.
    const checked = removeForbiddenPlayer(playSolo(startSolo(), [BIA]), ANA, 'Ana');
    expect(totals(checked.score)).toEqual({ 'p:1': 1, 'p:2': 1, 'p:3': 0 });
    expect(currentTurn(checked.turns).player).toBe(BIA);

    // O último da última rodada saiu: a partida acaba em vez de recomeçar a rodada.
    const last = confirmForbiddenTurn(playSolo(next, []));
    const closed = removeForbiddenPlayer(last, CAIO, 'Caio');
    expect(closed.status).toBe('playing');
    expect(closed.score.rounds).toHaveLength(2);
    expect(currentTurn(closed.turns).player).toBe(BIA);
    expect(removeForbiddenPlayer(closed, BIA, 'Bia').status).toBe('finished');
  });

  it('se sai quem só adivinhava, a vez continua', () => {
    const state = beginForbiddenTurn(startSolo(), word('a'));
    const next = removeForbiddenPlayer(state, CAIO, 'Caio');
    expect(next.proibida!.turn).toEqual(state.proibida!.turn);
    expect(markForbiddenWord(next, 'hit', word('b'), 1, CAIO)).toBe(next);
  });
});
