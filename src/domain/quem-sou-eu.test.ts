import {
  canOfferQse,
  createQse,
  currentQsePlayer,
  markQseGuessed,
  nextQsePlayer,
  nextReveal,
  passQseTurn,
  pickCharacters,
  playersInPlay,
  qsePlacement,
  qseUndoLabel,
  revealing,
  writeCharacter,
  writingPair,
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
      { position: 1, player: bia, character: 'Shrek', lost: false },
      { position: 2, player: ana, character: 'Batman', lost: false },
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
