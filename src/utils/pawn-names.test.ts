import { pawnNameSizes } from '@/utils/pawn-names';

describe('nomes embaixo dos peões (RF-01.13)', () => {
  it('mantém a letra normal no nome que cabe', () => {
    expect(pawnNameSizes(['Ana', 'Maria Clara', 'Zé'], 360, 1)).toEqual([16, 16, 16]);
  });

  it('diminui só a letra do nome que não cabe', () => {
    const [ana, wellington, guilherme] = pawnNameSizes(['Ana', 'Wellington', 'Guilherme'], 360, 1)!;
    expect(ana).toBe(16);
    expect(wellington).toBeLessThan(16);
    expect(guilherme).toBeLessThan(16);
  });

  it('usa a lista compacta quando um nome não cabe nem na menor letra', () => {
    expect(pawnNameSizes(['Ana', 'Anna Carolina Vasconcelos'], 360, 1)).toBeNull();
    expect(pawnNameSizes(['Ana', 'Anna Carolina Vasconcelos'], 800, 1)).toEqual([16, 16]);
  });

  it('considera a letra aumentada no aparelho', () => {
    expect(pawnNameSizes(['Wellington'], 390, 1)).not.toBeNull();
    expect(pawnNameSizes(['Wellington'], 390, 1.5)).toBeNull();
  });

  it('conta letra com acento como a mesma sem acento, e emoji como letra larga', () => {
    expect(pawnNameSizes(['Antônio'], 320, 1)).toEqual(pawnNameSizes(['Antonio'], 320, 1));
    expect(pawnNameSizes(['😀😀😀😀😀😀'], 360, 1)).toBeNull();
  });

  it('usa a lista compacta com mais de 8 jogadores', () => {
    const names = [...'ABCDEFGH'];
    expect(pawnNameSizes(names, 360, 1)).toHaveLength(8);
    expect(pawnNameSizes([...names, 'I'], 360, 1)).toBeNull();
  });
});
