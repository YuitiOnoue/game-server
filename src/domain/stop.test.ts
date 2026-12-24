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
  callStopFromDevice,
  closeStopRound,
  DEFAULT_STOP_CONFIG,
  drawStopLetter,
  expireStop,
  goToStopCategory,
  HARD_LETTERS,
  markStopAnswer,
  MAX_STOP_ANSWER_LENGTH,
  MAX_STOP_CATEGORIES,
  restartStopClock,
  saveStopAnswers,
  saveStopTime,
  stopLetters,
  stopMark,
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

describe('Stop online (STP-05)', () => {
  const NOW = 1_000;
  /** Ana (1) e Bia (2) têm aparelho; Caio (3) escreve no papel. */
  const devices = [1, 2];
  function writing(config: Partial<StopConfig> = {}) {
    const state = drawStopLetter(addPlayerToMatch(start(config), 3), random(), { now: NOW });
    const { letter } = state.stop!.round!;
    return { state, letter, word: (rest: string) => `${letter}${rest}` };
  }

  it('só para com tudo preenchido e espera as respostas dos outros aparelhos (STP-05.3)', () => {
    const { state, word } = writing();
    expect(callStopFromDevice(state, 2, [word('a'), '  '], devices)).toBe(state);
    const stopped = callStopFromDevice(state, 2, [` ${word('a')} `, word('b')], devices);
    expect(stopped.stop!.round).toMatchObject({
      phase: 'scoring',
      stoppedBy: 2,
      pending: [1],
      answers: { 2: [word('a'), word('b')] },
      marks: [{ 3: 10 }, { 3: 10 }],
    });

    // Um rascunho atrasado não conta; as finais contam uma vez só (STP-05.4).
    expect(saveStopAnswers(stopped, 1, [word('x'), ''], false)).toBe(stopped);
    const done = saveStopAnswers(stopped, 1, [word('x'), ''], true);
    expect(done.stop!.round!.pending).toEqual([]);
    expect(saveStopAnswers(done, 1, [word('z'), word('z')], true)).toBe(done);
  });

  it('dois toques em "Stop!" juntos: o segundo entrega as respostas', () => {
    const { state, word } = writing();
    const first = callStopFromDevice(state, 2, [word('a'), word('b')], devices);
    const second = callStopFromDevice(first, 1, [word('c'), word('d')], devices);
    expect(second.stop!.round).toMatchObject({ stoppedBy: 2, pending: [] });
    expect(second.stop!.round!.answers![1]).toEqual([word('c'), word('d')]);
  });

  it('sugere 10, 5 ou 0, e o que o host marca vale mais (STP-05.5)', () => {
    const { state, letter, word } = writing({ categories: ['Nome', 'Cor', 'Lugar'] });
    let round = callStopFromDevice(state, 2, [word('ábc'), 'zzz', word('q')], devices);
    round = saveStopAnswers(round, 1, [`${letter.toLowerCase()}ABC`, word('r'), ''], true);
    const marks = (id: number) => [0, 1, 2].map((i) => stopMark(round.stop!.round!, i, id));
    expect(marks(1)).toEqual([5, 10, 0]);
    expect(marks(2)).toEqual([5, letter === 'Z' ? 10 : 0, 10]);
    expect(marks(3)).toEqual([10, 10, 10]);
    round = markStopAnswer(round, 0, 1, 10);
    expect(marks(1)).toEqual([10, 10, 0]);
    expect(stopRoundPoints(round.stop!.round!, 1)).toBe(20);
    expect(totals(closeStopRound(round).score)).toEqual({ 'p:1': 20, 'p:2': 15, 'p:3': 30 });
  });

  it('o tempo encerra a escrita, e o desfazer do fim o recomeça', () => {
    const { state } = writing({ seconds: 60 });
    expect(state.stop!.round!.endsAt).toBe(NOW + 60_000);
    expect(expireStop(state, NOW + 59_999, devices)).toBe(state);
    expect(expireStop(state, NOW + 60_000, devices).stop!.round).toMatchObject({
      phase: 'scoring',
      stoppedBy: null,
      pending: [1, 2],
    });
    const reopened = applyAction(applyAction(state, { type: 'finish' }), { type: 'undo' });
    expect(restartStopClock(reopened, 500_000).stop!.round!.endsAt).toBe(560_000);
    const untimed = writing({ seconds: null }).state;
    expect(untimed.stop!.round!.endsAt).toBeNull();
    expect(expireStop(untimed, 1e12, devices)).toBe(untimed);
  });

  it('recusa respostas fora do formato, de quem não joga ou numa rodada no papel', () => {
    const { state } = writing();
    expect(saveStopAnswers(state, 1, ['a'], true)).toBe(state);
    expect(saveStopAnswers(state, 9, ['a', 'b'], true)).toBe(state);
    const paper = drawStopLetter(start(), random());
    expect(saveStopAnswers(paper, 1, ['a', 'b'], true)).toBe(paper);
    const long = saveStopAnswers(state, 1, ['a'.repeat(80), 'b'], false);
    expect(long.stop!.round!.answers![1][0]).toHaveLength(MAX_STOP_ANSWER_LENGTH);
  });
});
