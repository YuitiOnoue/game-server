import { continuaSemHost, momentoDaTela } from './jogada';
import { lerTelaConvidado } from './lobby';
import {
  conferirEscritas,
  lerProxima,
  lerVez,
  mensagemEscritas,
  mensagemProxima,
  palavraDoDicionario,
  proximoJogador,
  proximoNumero,
  telaPalavras,
  telaPalavrasEspera,
  type VezPalavras,
} from './palavras';

const JOGADORES = [
  { id: 1, name: 'Ana' },
  { id: 2, name: 'Bia', cor: 3 },
  { id: 3, name: 'Caio' },
];
const vez: VezPalavras = {
  sessionId: 7,
  codigo: 'ABCDE',
  jogador: 2,
  numero: 10,
  aqui: false,
  palavra: { texto: 'Titanic', categoria: 'Filmes', proibidas: ['gelo'] },
  recomecou: false,
  acabou: false,
  origem: { tipo: 'dicionario', categoria: 'Filmes', proibidas: true },
};
const pelaSala = (dados: unknown) => JSON.parse(JSON.stringify(dados)) as Record<string, unknown>;

describe('Palavras online (RF-08.12)', () => {
  it('manda a palavra só ao aparelho de quem está na vez (RF-14.8)', () => {
    const tela = telaPalavras(vez, 2, JOGADORES);
    expect(tela).toMatchObject({ nome: 'Bia', cor: 3, palavra: vez.palavra });
    expect(lerTelaConvidado(pelaSala(tela))).toEqual(tela);
    for (const outro of [1, 3, 99]) expect(telaPalavras(vez, outro, JOGADORES)).toBeNull();

    const espera = telaPalavrasEspera(vez, 3, JOGADORES);
    expect(espera).toMatchObject({ nome: 'Caio', quem: { id: 2, name: 'Bia', cor: 3 } });
    expect(JSON.stringify(espera)).not.toMatch(/Titanic|gelo/);
    expect(lerTelaConvidado(pelaSala(espera))).toEqual(espera);
  });

  it('com a palavra no celular do host, nenhum aparelho a recebe (RF-14.5)', () => {
    expect(telaPalavras({ ...vez, aqui: true }, 2, JOGADORES)).toBeNull();
    expect(telaPalavrasEspera({ ...vez, aqui: true }, 2, JOGADORES)).toMatchObject({
      quem: { id: 2 },
    });
  });

  it('só leva as proibidas com a opção ligada', () => {
    const word = { text: 'Up', category: '', forbidden: ['balão'] };
    expect(palavraDoDicionario(word, false)).toEqual({ texto: 'Up', categoria: '' });
    expect(palavraDoDicionario(word, true).proibidas).toEqual(['balão']);
  });

  it('o pedido da próxima leva o número da palavra e espera o host (RF-14.9)', () => {
    expect(lerProxima(pelaSala(mensagemProxima(10)))).toBe(10);
    expect(lerProxima({ acao: 'palavras-proxima', numero: 'x' })).toBeNull();
    expect(lerProxima({ acao: 'outra', numero: 10 })).toBeNull();

    const tela = telaPalavras(vez, 2, JOGADORES)!;
    expect(momentoDaTela(tela)).toBe('palavras:10');
    expect(momentoDaTela({ ...tela, acabou: true })).toBeNull();
    expect(continuaSemHost(tela)).toBe(true);
    expect(continuaSemHost(telaPalavrasEspera(vez, 3, JOGADORES)!)).toBe(false);
  });

  it('numera sempre para a frente e segue a ordem da sessão', () => {
    expect(proximoNumero(null, 5)).toBe(5);
    expect(proximoNumero(vez, 5)).toBe(11);
    expect(proximoNumero(vez, 50)).toBe(50);
    expect(proximoJogador([1, 2, 3], 3)).toBe(1);
    expect(proximoJogador([1, 2, 3], 2)).toBe(3);
    expect(proximoJogador([], 2)).toBeNull();
  });

  it('confere as palavras escritas no aparelho com as regras do passa e repassa', () => {
    const conferir = (palavras: unknown, quantas: number) =>
      conferirEscritas({ acao: 'palavras-escritas', palavras }, ['Avião'], quantas);
    expect(conferirEscritas(pelaSala(mensagemEscritas([' Navio  azul '])), [], 1)).toEqual([
      'Navio azul',
    ]);
    expect(conferir(['aviao'], 1)).toBeNull();
    expect(conferir(['Navio'], 2)).toBeNull();
    expect(conferir(['x'.repeat(41)], 1)).toBeNull();
    expect(conferir([1], 1)).toBeNull();
    expect(conferir('Navio', 1)).toBeNull();
  });

  it('lê a tela de escrever e recusa formatos errados', () => {
    const tela = {
      tela: 'palavras-escrever',
      nome: 'Bia',
      momento: 'palavras:1',
      quantas: 3,
      enviadas: false,
      tentativa: 0,
      erro: null,
    };
    expect(lerTelaConvidado(tela)).toEqual(tela);
    expect(momentoDaTela(lerTelaConvidado(tela))).toBe('palavras-escrever:palavras:1:0');
    expect(momentoDaTela(lerTelaConvidado({ ...tela, enviadas: true }))).toBeNull();
    expect(lerTelaConvidado({ ...tela, quantas: 11 })).toBeNull();
    expect(lerTelaConvidado({ tela: 'palavras', nome: 'Bia', numero: 1 })).toBeNull();
    expect(lerTelaConvidado({ tela: 'palavras-espera', nome: 'Bia', quem: {} })).toBeNull();
  });

  it('recupera a vez guardada depois de o host recarregar', () => {
    expect(lerVez(JSON.stringify(vez))).toEqual(vez);
    const grupo = { ...vez, palavra: { texto: 'Sol' }, origem: { tipo: 'grupo', porJogador: 3 } };
    expect(lerVez(JSON.stringify(grupo))).toEqual(grupo);
    for (const texto of [null, '', '{', '[]', JSON.stringify({ ...vez, origem: null })]) {
      expect(lerVez(texto)).toBeNull();
    }
  });
});
