import {
  addQseTime,
  canOfferPodium,
  canOfferQse,
  createQse,
  currentQsePlayer,
  isLastQseRound,
  markQseGuessed,
  nextQsePlayer,
  nextReveal,
  passQseTurn,
  pendingWriters,
  pickCharacters,
  playersInPlay,
  qseGuessDetail,
  qsePlacement,
  qseRound,
  qseUndoLabel,
  revealing,
  writeCharacter,
  writingPair,
  writtenCharacters,
  type QseState,
} from './quem-sou-eu';
import { seededRandom } from './random';

const ana = { id: 1, name: 'Ana' };
const bia = { id: 2, name: 'Bia' };
const caio = { id: 3, name: 'Caio' };
const players = [ana, bia, caio];

function emJogo(): QseState {
  let s = createQse({
    players,
    source: 'dicionario',
    turnSeconds: null,
    characters: ['Batman', 'Shrek', 'Saci'],
  });
  s = nextReveal(nextReveal(nextReveal(s)));
  return s;
}

describe('Quem sou eu? (QSE)', () => {
  it('QSE-01.1: precisa de 2 jogadores', () => {
    expect(canOfferQse(1)).toBe(false);
    expect(canOfferQse(2)).toBe(true);
    expect(() => createQse({ players: [ana], source: 'jogadores', turnSeconds: null })).toThrow();
  });

  it('QSE-01.3: sorteia personagens diferentes, primeiro os que não saíram na sessão', () => {
    const pool = [
      { id: 1, text: 'Batman' },
      { id: 2, text: 'batman' },
      { id: 3, text: ' Shrek ' },
      { id: 4, text: 'Saci' },
      { id: 5, text: 'Elsa' },
    ];
    const texts = (list: { text: string }[] | null) => list?.map((w) => w.text.trim()).sort();
    expect(texts(pickCharacters(pool, new Set(), 4, seededRandom(1))?.words ?? null)).toEqual([
      'Batman',
      'Elsa',
      'Saci',
      'Shrek',
    ]);
    // Já saíram Batman e Shrek: os dois de agora são Saci e Elsa.
    for (let seed = 1; seed <= 20; seed++) {
      expect(
        texts(pickCharacters(pool, new Set([1, 3]), 2, seededRandom(seed))?.words ?? null),
      ).toEqual(['Elsa', 'Saci']);
    }
    // Faltando, completa com os que já saíram, sem repetir nome.
    const tres = pickCharacters(pool, new Set([1, 3]), 3, seededRandom(2))!.words;
    expect(texts(tres)).toContain('Elsa');
    expect(texts(tres)).toContain('Saci');
    expect(pickCharacters(pool.slice(0, 2), new Set(), 2, seededRandom(1))).toBeNull();
  });

  it('QSE-02: cada um escreve o personagem do seguinte, e o último escreve o do primeiro', () => {
    let s = createQse({ players, source: 'jogadores', turnSeconds: 60 });
    expect(s.phase).toBe('escrever');
    expect(writingPair(s)).toEqual({ writer: ana, target: bia });
    expect(writeCharacter(s, '   ')).toBe(s);
    s = writeCharacter(s, 'Shrek');
    expect(writingPair(s)).toEqual({ writer: bia, target: caio });
    s = writeCharacter(s, '  Saci   Pererê ');
    expect(writingPair(s)).toEqual({ writer: caio, target: ana });
    s = writeCharacter(s, 'Batman');
    expect(s.phase).toBe('distribuir');
    expect(s.characters).toEqual({ 1: 'Batman', 2: 'Shrek', 3: 'Saci Pererê' });
  });

  it('QSE-07.3: com a sala, escrevem em qualquer ordem, uma vez cada um', () => {
    let s = createQse({ players, source: 'jogadores', turnSeconds: null });
    s = writeCharacter(s, 'Batman', caio.id);
    expect(pendingWriters(s)).toEqual([ana, bia]);
    expect(writeCharacter(s, 'Outro', caio.id)).toBe(s);
    s = writeCharacter(s, 'Shrek', ana.id);
    expect(writingPair(s)).toEqual({ writer: bia, target: caio });
    expect(writingPair(s, ana.id)).toBeNull();
    s = writeCharacter(s, 'Saci', bia.id);
    expect(s).toMatchObject({ phase: 'distribuir', step: 0 });
    expect(s.characters).toEqual({ 1: 'Batman', 2: 'Shrek', 3: 'Saci' });
  });

  it.each(['random', 'hidden'] as const)(
    'QSE-01.7: %s sorteia um destinatário diferente para cada jogador',
    (recipient) => {
      let state = createQse(
        { players, source: 'jogadores', turnSeconds: null, recipient },
        () => 0.5,
      );
      expect(writingPair(state)).toEqual({ writer: ana, target: caio });
      state = writeCharacter(state, 'Saci', caio.id);
      expect(pendingWriters(state)).toEqual([ana, bia]);
      state = writeCharacter(state, 'Elsa', ana.id);
      state = writeCharacter(state, 'Shrek', bia.id);
      expect(state.characters).toEqual({ [ana.id]: 'Shrek', [bia.id]: 'Saci', [caio.id]: 'Elsa' });
      expect(revealing(state)).toEqual({ player: ana, character: 'Shrek' });
      expect(currentQsePlayer(nextReveal(nextReveal(nextReveal(state))))).toEqual(ana);
    },
  );

  it('QSE-02.3: mostra os já escolhidos, menos os escondidos, só na escrita', () => {
    const novo = (showWritten?: boolean) =>
      createQse({ players, source: 'jogadores', turnSeconds: null, showWritten });
    let s = novo(true);
    expect(writtenCharacters(s, [ana.id])).toEqual([{ player: ana, character: null }]);
    s = writeCharacter(s, 'Batman', caio.id);
    expect(writtenCharacters(s, [ana.id])).toEqual([{ player: ana, character: null }]);
    expect(writtenCharacters(s, [bia.id])).toEqual([
      { player: ana, character: 'Batman' },
      { player: bia, character: null },
    ]);
    s = writeCharacter(writeCharacter(s, 'Shrek', ana.id), 'Saci', bia.id);
    expect(s.phase).toBe('distribuir');
    expect(writtenCharacters(s, [ana.id])).toBeNull();

    // Desligada, ou num jogo salvo antes da opção.
    for (const semOpcao of [novo(false), novo()]) {
      expect(writtenCharacters(writeCharacter(semOpcao, 'Shrek'), [ana.id])).toBeNull();
    }
  });

  it('QSE-03: a mesa vê o personagem de cada um, na ordem da roda', () => {
    let s = createQse({
      players,
      source: 'dicionario',
      turnSeconds: null,
      characters: ['Batman', 'Shrek', 'Saci'],
    });
    expect(s.phase).toBe('distribuir');
    expect(revealing(s)).toEqual({ player: ana, character: 'Batman' });
    s = nextReveal(s);
    expect(revealing(s)).toEqual({ player: bia, character: 'Shrek' });
    s = nextReveal(nextReveal(s));
    expect(s.phase).toBe('jogo');
    expect(currentQsePlayer(s)).toEqual(ana);
  });

  it('QSE-04.2/04.3: "não" e palpite errado passam a vez em roda', () => {
    let s = emJogo();
    s = passQseTurn(s);
    expect(currentQsePlayer(s)).toEqual(bia);
    s = passQseTurn(passQseTurn(s));
    expect(currentQsePlayer(s)).toEqual(ana);
  });

  it('QSE-04.4/05.1: quem acerta sai da roda; o último perde', () => {
    let s = emJogo();
    s = passQseTurn(s); // Bia
    s = markQseGuessed(s); // Bia acertou, vez de Caio
    expect(currentQsePlayer(s)).toEqual(caio);
    expect(playersInPlay(s)).toEqual([ana, caio]);
    s = passQseTurn(s); // pula Bia, volta para Ana
    expect(currentQsePlayer(s)).toEqual(ana);
    s = markQseGuessed(s);
    expect(s.phase).toBe('fim');
    expect(currentQsePlayer(s)).toBeNull();
    expect(qsePlacement(s)).toEqual([
      { position: 1, player: bia, character: 'Shrek', lost: false, round: 1, seconds: 0 },
      { position: 2, player: ana, character: 'Batman', lost: false, round: 2, seconds: 0 },
      { position: 3, player: caio, character: 'Saci', lost: true },
    ]);
    expect(passQseTurn(s)).toBe(s);
    expect(markQseGuessed(s)).toBe(s);
  });

  it('QSE-04.8: o próximo pula quem já acertou e é quem recebe a vez', () => {
    const vezDaBia = passQseTurn(emJogo());
    expect(nextQsePlayer(vezDaBia)).toEqual(caio);
    // Bia acerta: vez de Caio, e a roda volta para Ana.
    const vezDoCaio = markQseGuessed(vezDaBia);
    expect(nextQsePlayer(vezDoCaio)).toEqual(ana);
    const vezDaAna = passQseTurn(vezDoCaio);
    expect(nextQsePlayer(vezDaAna)).toEqual(caio);
    expect(currentQsePlayer(passQseTurn(vezDaAna))).toEqual(caio);
    expect(nextQsePlayer(markQseGuessed(vezDaAna))).toBeNull();
  });

  it('conta as jogadas para trocar o timer a cada vez (QSE-01.4)', () => {
    const s = emJogo();
    expect(passQseTurn(s).moves).toBe(s.moves + 1);
    expect(markQseGuessed(s).moves).toBe(s.moves + 1);
  });
});

describe('o que o "Desfazer" vai desfazer (QSE-06.2)', () => {
  it('muda com a fase e a jogada', () => {
    const escrita = createQse({ players, source: 'jogadores', turnSeconds: null });
    expect(qseUndoLabel(null, escrita)).toBe('Desfazer');
    expect(qseUndoLabel(escrita, writeCharacter(escrita, 'Shrek'))).toBe(
      'Desfazer personagem escrito',
    );

    const inicio = createQse({
      players,
      source: 'dicionario',
      turnSeconds: null,
      characters: ['Batman', 'Shrek', 'Saci'],
    });
    const segundo = nextReveal(inicio);
    const terceiro = nextReveal(segundo);
    expect(qseUndoLabel(inicio, segundo)).toBe('Desfazer próximo personagem');
    expect(qseUndoLabel(terceiro, nextReveal(terceiro))).toBe('Desfazer começo do jogo');

    const jogo = emJogo();
    expect(qseUndoLabel(jogo, passQseTurn(jogo))).toBe('Desfazer passagem de vez');
    expect(qseUndoLabel(jogo, markQseGuessed(jogo))).toBe('Desfazer acerto');
  });
});

describe('rodada, tempo e desempate (QSE-04.6, QSE-04.7, QSE-05.1)', () => {
  const names = (s: QseState) => qsePlacement(s).map((r) => r.player.name);

  it('a rodada vira quando a volta acaba, também se o último da roda já saiu', () => {
    let s = emJogo();
    expect(qseRound(s)).toBe(1);
    s = passQseTurn(passQseTurn(s)); // Caio
    expect(qseRound(s)).toBe(1);
    s = markQseGuessed(s); // Caio sai e a volta acaba
    expect([qseRound(s), currentQsePlayer(s)?.name]).toEqual([2, 'Ana']);
    s = passQseTurn(passQseTurn(s)); // Bia agora é a última da roda
    expect([qseRound(s), currentQsePlayer(s)?.name]).toEqual([3, 'Ana']);
  });

  it('exemplo da issue: rodada anterior na frente; na mesma, o menor tempo', () => {
    const quatro = [ana, bia, caio, { id: 4, name: 'Davi' }];
    let s: QseState = {
      ...createQse({
        players: quatro,
        source: 'dicionario',
        turnSeconds: null,
        characters: ['A', 'B', 'C', 'D'],
      }),
      phase: 'jogo',
      round: 3,
      times: { 1: 100_000, 2: 90_000, 3: 40_000 },
    };
    s = markQseGuessed(addQseTime(s, 30_000));
    expect(names(s)).toEqual(['Ana']);
    s = markQseGuessed(addQseTime(s, 5_000));
    expect(names(s)).toEqual(['Bia', 'Ana']);
    s = passQseTurn(passQseTurn(s));
    expect(qseRound(s)).toBe(4);
    s = markQseGuessed(addQseTime(s, 10_000));
    expect(s.phase).toBe('fim');
    expect(qsePlacement(s).map((r) => qseGuessDetail(r.round, r.seconds))).toEqual([
      'Rodada 3 · 1:35',
      'Rodada 3 · 2:10',
      'Rodada 4 · 0:50',
      null,
    ]);
    expect(names(s)).toEqual(['Bia', 'Ana', 'Caio', 'Davi']);
  });

  it('com o mesmo tempo na tela, vale a ordem de acerto', () => {
    let s = markQseGuessed(addQseTime(emJogo(), 5_900));
    s = markQseGuessed(addQseTime(s, 5_100));
    expect(names(s)).toEqual(['Ana', 'Bia', 'Caio']);
  });

  it('jogo salvo antes da rodada e do tempo continua, com os acertos antigos na frente', () => {
    const { round, times, guessedRounds, finish, ...antigo } = {
      ...emJogo(),
      times: undefined,
      guessedRounds: undefined,
      guessed: [caio.id],
    };
    expect([round, times, guessedRounds, finish]).toEqual([1, undefined, undefined, 'ultimo']);
    const s = markQseGuessed(addQseTime(antigo, 1_000));
    expect(s.phase).toBe('fim');
    expect(qsePlacement(s).map((r) => [r.player.name, r.round, r.lost])).toEqual([
      ['Caio', undefined, false],
      ['Ana', 1, false],
      ['Bia', undefined, true],
    ]);
  });
});

describe('terminar com 3 acertos (QSE-01.5, QSE-05.3)', () => {
  const cinco = [1, 2, 3, 4, 5].map((id) => ({ id, name: `J${id}` }));
  const podio = (lista = cinco): QseState => {
    const s = createQse({
      players: lista,
      source: 'dicionario',
      turnSeconds: null,
      finish: 'podio',
      characters: lista.map((p) => `P${p.id}`),
    });
    return { ...s, phase: 'jogo', round: 1 };
  };
  const jogar = (s: QseState, jogadas: string) =>
    [...jogadas].reduce((t, j) => (j === 'A' ? markQseGuessed(t) : passQseTurn(t)), s);

  it('só vale a partir de 5 jogadores', () => {
    expect([canOfferPodium(4), canOfferPodium(5)]).toEqual([false, true]);
    expect(podio(cinco.slice(0, 4)).finish).toBe('ultimo');
    expect(podio().finish).toBe('podio');
  });

  it('a rodada do terceiro acerto vai até o fim, e quem não acertou fica sem posição', () => {
    let s = jogar(podio(), 'AAA');
    expect(s.phase).toBe('jogo');
    expect(isLastQseRound(s)).toBe(true);
    s = jogar(s, '..');
    expect(s.phase).toBe('fim');
    expect(isLastQseRound(s)).toBe(false);
    expect(qsePlacement(s).map((r) => [r.player.id, r.position, r.lost])).toEqual([
      [1, 1, false],
      [2, 2, false],
      [3, 3, false],
      [4, null, false],
      [5, null, false],
    ]);
  });

  it('QSE-04.8: na última rodada, o próximo só existe se ainda vai jogar', () => {
    const s = jogar(podio(), 'AAA');
    expect(nextQsePlayer(s)?.id).toBe(5);
    expect(nextQsePlayer(jogar(s, '.'))).toBeNull();
    expect(nextQsePlayer(jogar(s, 'A'))).toBeNull();
  });

  it('acaba na hora se o terceiro acerto fecha a rodada', () => {
    const s = jogar(podio(), 'AA..A');
    expect(s.phase).toBe('fim');
  });

  it('com mais de 3 acertos, até o último da roda entra no pódio pelo tempo', () => {
    let s = podio();
    for (const ms of [50_000, 40_000, 30_000, 20_000]) s = markQseGuessed(addQseTime(s, ms));
    expect(s.phase).toBe('jogo'); // Sobrou um, mas ele ainda joga nesta rodada.
    s = markQseGuessed(addQseTime(s, 10_000));
    expect(s.phase).toBe('fim');
    expect(qsePlacement(s).map((r) => r.player.id)).toEqual([5, 4, 3, 2, 1]);
  });

  it('"Só faltar um" acaba na hora, mesmo que ele ainda fosse jogar', () => {
    const s = jogar({ ...podio(), finish: 'ultimo' }, 'AAAA');
    expect(s.phase).toBe('fim');
    expect(qsePlacement(s)[4]).toMatchObject({ position: 5, lost: true });
  });
});
