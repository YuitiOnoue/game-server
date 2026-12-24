import {
  JuntarPartes,
  MAX_PARTES,
  TAMANHO_PARTE,
  dividir,
  lerPacote,
  lerParte,
} from './passar-host';
import { MAX_BYTES_HOST, bytesUtf8 } from './protocolo';

const APARELHO = '0123456789ab';
const pacote = (texto: string) => ({
  chave: 'a'.repeat(32),
  hostId: 2,
  ligacoes: { [APARELHO]: 3 },
  sessao: { texto },
});

describe('pacote da sessão para o novo host (RF-14.15)', () => {
  it.each([
    ['acentos', 'ção€'],
    ['emoji cortado entre partes', '🎲'],
    ['aspas e barras', '"\\'],
    ['quebras de linha', '\n\t'],
  ])('divide e junta %s dentro do limite da sala', (_, texto) => {
    const original = pacote('x' + texto.repeat(6000));
    const partes = dividir(original)!;
    expect(partes.length).toBeGreaterThan(1);
    const juntar = new JuntarPartes();
    let inteiro: string | null = null;
    for (const parteSessao of partes) {
      const mensagem = JSON.stringify({ t: 'para', aparelho: APARELHO, dados: { parteSessao } });
      expect(bytesUtf8(mensagem)).toBeLessThanOrEqual(MAX_BYTES_HOST);
      expect(inteiro).toBeNull();
      inteiro = juntar.receber(lerParte(JSON.parse(mensagem).dados)!);
    }
    expect(lerPacote(inteiro!)).toEqual(original);
  });

  it('recusa uma sessão grande demais', () => {
    expect(dividir(pacote('x'.repeat(TAMANHO_PARTE * MAX_PARTES)))).toBeNull();
  });

  it('ignora parte fora de ordem e recomeça na primeira', () => {
    const juntar = new JuntarPartes();
    expect(juntar.receber({ parte: 1, total: 2, texto: 'b' })).toBeNull();
    expect(juntar.receber({ parte: 0, total: 2, texto: 'velho' })).toBeNull();
    expect(juntar.receber({ parte: 0, total: 2, texto: 'a' })).toBeNull();
    expect(juntar.receber({ parte: 1, total: 2, texto: 'b' })).toBe('ab');
  });

  it('não confunde uma tela com uma parte e recusa pacote inválido', () => {
    expect(lerParte({ tela: 'espera', nome: 'Ana' })).toBeNull();
    expect(lerParte({ parteSessao: { parte: 2, total: 2, texto: '' } })).toBeNull();
    expect(lerParte({ parteSessao: { parte: 0, total: MAX_PARTES + 1, texto: '' } })).toBeNull();
    expect(lerPacote('{')).toBeNull();
    expect(lerPacote(JSON.stringify({ ...pacote(''), chave: 'x' }))).toBeNull();
    expect(lerPacote(JSON.stringify({ ...pacote(''), hostId: '2' }))).toBeNull();
    expect(lerPacote(JSON.stringify({ ...pacote(''), ligacoes: { x: 1 } }))).toBeNull();
  });
});
