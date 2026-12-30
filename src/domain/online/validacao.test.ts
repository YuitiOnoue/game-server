import { inteiro, natural, objeto, textos } from './validacao';

describe('validação dos dados da sala (RF-14.13)', () => {
  it('objeto recusa null, listas e valores simples', () => {
    expect(objeto({})).toBe(true);
    for (const valor of [null, undefined, 'a', 1, []]) expect(objeto(valor)).toBe(false);
  });

  it('inteiro e natural recusam frações, texto e números fora do limite seguro', () => {
    expect(inteiro(-1)).toBe(true);
    expect(natural(0)).toBe(true);
    expect(natural(-1)).toBe(false);
    for (const valor of [1.5, NaN, Infinity, 2 ** 53, '1', null]) {
      expect(inteiro(valor)).toBe(false);
      expect(natural(valor)).toBe(false);
    }
  });

  it('textos aceita só lista de textos', () => {
    expect(textos([])).toBe(true);
    expect(textos(['a', 'b'])).toBe(true);
    for (const valor of [['a', 1], 'a', null]) expect(textos(valor)).toBe(false);
  });
});
