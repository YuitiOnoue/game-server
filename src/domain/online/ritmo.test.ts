import { MENSAGENS_POR_SEGUNDO, RAJADA_CONVIDADO, RitmoConvidados } from './ritmo';

describe('limite de mensagens do convidado (RF-14.13)', () => {
  it('aceita a rajada, recusa o excesso só daquele aparelho e refaz a reserva com o tempo', () => {
    const ritmo = new RitmoConvidados();
    for (let i = 0; i < RAJADA_CONVIDADO; i++) expect(ritmo.permite('a', 0)).toBe(true);
    expect(ritmo.permite('a', 0)).toBe(false);
    expect(ritmo.permite('b', 0)).toBe(true);
    for (let i = 0; i < MENSAGENS_POR_SEGUNDO; i++) expect(ritmo.permite('a', 1000)).toBe(true);
    expect(ritmo.permite('a', 1000)).toBe(false);
  });

  it('esquecer aparelhos parados não devolve a reserva de quem está no limite', () => {
    const ritmo = new RitmoConvidados();
    for (let i = 0; i <= RAJADA_CONVIDADO; i++) ritmo.permite('a', 0);
    for (let i = 0; i < 300; i++) ritmo.permite(`outro-${i}`, 0);
    expect(ritmo.permite('a', 0)).toBe(false);
  });
});
