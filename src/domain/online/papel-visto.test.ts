import type { TelaConvidado } from './lobby';
import { lerPapelVisto, papelDaTela, podeRever } from './papel-visto';

const revelar = {
  tela: 'impostor-revelar',
  nome: 'Bia',
  papel: 'inocente',
  palavra: 'Praia',
  dica: null,
  momento: '7:1',
} as const;
const rodada = (momento?: string): TelaConvidado => ({
  tela: 'impostor-rodada',
  nome: 'Bia',
  rodada: 2,
  comeca: null,
  sairam: [],
  saiu: false,
  votacao: false,
  timer: null,
  palavras: null,
  podeArriscar: false,
  ...(momento && { momento }),
});

describe('papel guardado no aparelho (IMP-10.9)', () => {
  it('vale em todas as rodadas da mesma partida e sala', () => {
    const papel = papelDaTela('ABCDE', revelar)!;
    expect(papel).toEqual({ codigo: 'ABCDE', partida: '7', palavra: 'Praia', dica: null });
    expect(podeRever(papel, 'ABCDE', rodada('7:2'))).toBe(true);
    expect(podeRever(papel, 'ABCDE', rodada('8:1'))).toBe(false);
    expect(podeRever(papel, 'FGHJK', rodada('7:2'))).toBe(false);
    expect(podeRever(papel, 'ABCDE', rodada())).toBe(false);
    expect(podeRever(papel, 'ABCDE', { tela: 'espera', nome: 'Bia' })).toBe(false);
  });

  it('não guarda sem saber a partida nem em outra tela', () => {
    expect(papelDaTela('ABCDE', { ...revelar, momento: undefined })).toBeNull();
    expect(papelDaTela('ABCDE', rodada('7:1'))).toBeNull();
    expect(papelDaTela('ABCDE', null)).toBeNull();
  });

  it('lê só o formato conhecido', () => {
    const papel = { codigo: 'ABCDE', partida: '7', palavra: null, dica: 'Verão' };
    expect(lerPapelVisto(JSON.stringify(papel))).toEqual(papel);
    expect(lerPapelVisto(JSON.stringify({ ...papel, partida: 7 }))).toBeNull();
    expect(lerPapelVisto('{')).toBeNull();
    expect(lerPapelVisto(null)).toBeNull();
  });
});
