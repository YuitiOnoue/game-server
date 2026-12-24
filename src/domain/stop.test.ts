import {
  addPlayerToMatch,
  applyAction,
  createMatch,
  removePlayerFromMatch,
  type MatchState,
} from './match';
import { seededRandom } from './random';
import { totals } from './scoring';
import {
  addStopCategory,
  asksForAnotherStopRound,
  callStop,
  closeStopRound,
  DEFAULT_STOP_CONFIG,
  drawStopLetter,
  goToStopCategory,
  HARD_LETTERS,
  markStopAnswer,
  MAX_STOP_CATEGORIES,
  saveStopTime,
  stopLetters,
  stopMatchConfig,
  stopRoundPoints,
  type StopConfig,
} from './stop';

function start(config: Partial<StopConfig> = {}): MatchState {
  const full = { ...DEFAULT_STOP_CONFIG, categories: ['Nome', 'Cor'], ...config };
  const created = createMatch({
    config: stopMatchConfig(full),
    players: [1, 2],
    teams: [],
    stop: { config: full, used: [], round: null },
  });
  if (!created.ok) throw new Error(created.error);
  return created.match;
}

const random = () => seededRandom(7);
const scoring = (state: MatchState) => callStop(drawStopLetter(state, random()));

describe('Stop (STP)', () => {
  it('acrescenta categorias sem repetir nem passar do limite (STP-01.2)', () => {
    expect(addStopCategory(['Nome'], '  Time   de futebol ')).toEqual({
      ok: true,
      categories: ['Nome', 'Time de futebol'],
    });
    expect(addStopCategory(['Profissão'], 'profissao')).toEqual({ ok: false, error: 'duplicate' });
    expect(addStopCategory([], '  ')).toEqual({ ok: false, error: 'empty' });
    const full = Array.from({ length: MAX_STOP_CATEGORIES }, (_, i) => `C${i}`);
    expect(addStopCategory(full, 'Mais uma')).toEqual({ ok: false, error: 'tooMany' });
  });

  it('deixa as letras difíceis de fora, a não ser com a opção (STP-01.4)', () => {
    const easy = stopLetters(DEFAULT_STOP_CONFIG);
    expect(easy).toHaveLength(20);
    expect(easy.some((letter) => HARD_LETTERS.includes(letter))).toBe(false);
    expect(stopLetters({ ...DEFAULT_STOP_CONFIG, hardLetters: true })).toHaveLength(26);
  });

  it('não repete letra até acabarem e depois recomeça (STP-02.1)', () => {
    const rng = random();
    let state = start();
    const letters: string[] = [];
    for (let i = 0; i < 21; i++) {
      state = drawStopLetter(state, rng);
      letters.push(state.stop!.round!.letter);
    }
    expect(new Set(letters.slice(0, 20)).size).toBe(20);
    expect(letters[20]).not.toBe(letters[19]);
    expect(state.stop!.used).toEqual([letters[20]]);
  });

  it('guarda o tempo só da letra atual (STP-02.4)', () => {
    const state = drawStopLetter(start(), random());
    const { letter } = state.stop!.round!;
    expect(saveStopTime(state, letter, 900).stop!.round!.leftMs).toBe(900);
    expect(saveStopTime(state, letter === 'A' ? 'B' : 'A', 900)).toBe(state);
  });

  it('confere por categoria, soma e fecha a rodada num passo só de desfazer (STP-03)', () => {
    let state = scoring(start());
    expect(stopRoundPoints(state.stop!.round!, 1)).toBe(20);
    state = markStopAnswer(state, 0, 1, 5);
    state = markStopAnswer(state, 1, 2, 0);
    state = goToStopCategory(state, 1);
    expect(goToStopCategory(state, 2)).toBe(state);
    const closed = closeStopRound(state);
    expect(totals(closed.score)).toEqual({ 'p:1': 15, 'p:2': 10 });
    expect(closed.score.rounds).toHaveLength(2);
    expect(closed.stop!.round).toBeNull();

    const undone = applyAction(closed, { type: 'undo' });
    expect(undone.stop).toEqual(state.stop);
    expect(totals(undone.score)).toEqual({ 'p:1': 0, 'p:2': 0 });
    // A letra nova apaga o desfazer.
    expect(drawStopLetter(closed, random()).undo).toBeNull();
  });

  it('encerra na última rodada, e o desfazer reabre (STP-04.1)', () => {
    const state = markStopAnswer(scoring(start({ rounds: 1 })), 0, 2, 0);
    const finished = closeStopRound(state);
    expect(finished.status).toBe('finished');
    expect(finished.result).toEqual({ winners: ['p:1'], draw: false });
    expect(applyAction(finished, { type: 'undo' }).stop!.round!.phase).toBe('scoring');
  });

  it('sem número de rodadas, só o grupo encerra (STP-01.7)', () => {
    let state = start({ rounds: null });
    expect(asksForAnotherStopRound(state)).toBe(false);
    const rng = random();
    for (let i = 0; i < 25; i++) {
      state = callStop(drawStopLetter(state, rng));
      expect(asksForAnotherStopRound(state)).toBe(false);
      state = closeStopRound(markStopAnswer(state, 0, 2, 5));
      expect(state.status).toBe('playing');
      expect(asksForAnotherStopRound(state)).toBe(true);
    }
    const finished = applyAction(state, { type: 'finish' });
    expect(finished.result).toEqual({ winners: ['p:1'], draw: false });
    expect(asksForAnotherStopRound(finished)).toBe(false);
    expect(asksForAnotherStopRound(applyAction(finished, { type: 'undo' }))).toBe(true);
    // Com número fixo, a pergunta não aparece entre as rodadas.
    expect(asksForAnotherStopRound(closeStopRound(scoring(start({ rounds: 2 }))))).toBe(false);
  });

  it('quem sai fica congelado e quem chega na conferência começa sem pontos (STP-04.3)', () => {
    let state = scoring(start());
    state = removePlayerFromMatch(state, 2, 'Bia');
    state = addPlayerToMatch(state, 3);
    expect(totals(closeStopRound(state).score)).toEqual({ 'p:1': 20, 'p:2': 0, 'p:3': 0 });
  });
});
