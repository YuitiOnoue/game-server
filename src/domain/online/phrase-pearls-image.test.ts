import type { PearlsView, PearlView } from './adivinhe-a-frase';
import { imagePearls, pearlsText } from './phrase-pearls-image';

const pearl = (text: string, votes: number, guessed = true): PearlView => ({
  turn: { name: 'Caio' },
  author: { name: 'Bia' },
  text,
  votes,
  elapsedMs: 12_900,
  guessed,
});

const view = (pearls: PearlView[], extra: Partial<PearlsView> = {}): PearlsView => ({
  tela: 'adivinhe-a-frase-perolas',
  fastest: null,
  slowest: null,
  pearls,
  omitted: 0,
  ...extra,
});

describe('imagem das pérolas (FRA-05.4)', () => {
  it('leva as 5 mais votadas, na ordem da partida quando empatam, e conta o resto', () => {
    const pearls = [1, 0, 3, 1, 2, 3, 1].map((votes, i) => pearl(`Frase ${i}`, votes));
    const image = imagePearls(view(pearls, { omitted: 2 }));
    expect(image.pearls.map(({ text }) => text)).toEqual([
      'Frase 2',
      'Frase 5',
      'Frase 4',
      'Frase 0',
      'Frase 3',
    ]);
    expect(image.total).toBe(9);
    expect(pearls[0].text).toBe('Frase 0');
  });

  it('escreve o texto que vai no lugar da imagem', () => {
    const player = { name: 'Caio' };
    expect(
      pearlsText(
        view([pearl('Já vou', 1), pearl('Só mais uma', 0, false)], {
          fastest: { player, elapsedMs: 12_900 },
          omitted: 1,
        }),
      ),
    ).toBe(
      [
        'Adivinhe a frase: pérolas da partida',
        '',
        'Acerto mais rápido: Caio, 0:12',
        '',
        '“Já vou”',
        'Bia escreveu para Caio. Acertou em 0:12 · 1 voto',
        '',
        '“Só mais uma”',
        'Bia escreveu para Caio. Não acertou · Sem votação',
        '',
        'e mais 1 frase',
      ].join('\n'),
    );
    expect(pearlsText(view([pearl('Já vou', 2, false)]))).toContain('Ninguém acertou');
  });
});
