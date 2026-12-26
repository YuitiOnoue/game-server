import {
  aoReceberTela,
  continuaSemHost,
  doMomento,
  lerJogadaGuardada,
  momentoDaTela,
} from './jogada';
import { lerTelaConvidado } from './lobby';

const ler = (dados: object) => lerTelaConvidado(JSON.parse(JSON.stringify(dados)))!;

const top5 = (turn: number, phase: object) =>
  ler({
    tela: 'meu-top-5',
    nome: 'Bia',
    matchId: 4,
    turn,
    turns: 3,
    theme: 'Comidas',
    onTurn: { nome: 'Ana' },
    mine: false,
    phase,
  });
const frase = (guessing: boolean, phase: object) =>
  ler({
    tela: 'adivinhe-a-frase',
    nome: 'Bia',
    gameId: 2,
    turn: 1,
    round: 1,
    turnName: 'Ana',
    guessing,
    phase,
  });
const palpite = { kind: 'guess', items: ['a', 'b', 'c', 'd', 'e'], remainingMs: null };

describe('jogada guardada no convidado (RF-14.9)', () => {
  it('identifica a decisão pela partida, vez e fase, e ignora telas sem ação', () => {
    expect(momentoDaTela(top5(1, palpite))).toBe('meu-top-5:4:1:guess');
    expect(momentoDaTela(top5(2, palpite))).toBe('meu-top-5:4:2:guess');
    expect(momentoDaTela(top5(1, { kind: 'sent', remainingMs: 5 }))).toBeNull();
    expect(momentoDaTela(frase(false, { kind: 'writing' }))).toBe('adivinhe-a-frase:2:1:writing');
    expect(momentoDaTela(frase(true, { kind: 'writing' }))).toBeNull();
    expect(momentoDaTela(ler({ tela: 'espera', nome: 'Bia' }))).toBeNull();
    const escrever = {
      tela: 'impostor-escrever',
      nome: 'Bia',
      quem: 'jogador',
      dicaObrigatoria: true,
      erro: null,
      tentativa: 0,
    };
    expect(momentoDaTela(ler(escrever))).toBeNull();
    const pedida = momentoDaTela(ler({ ...escrever, momento: 'palavras:1' }));
    // Uma recusa do host é uma decisão nova: a palavra recusada não volta a ser enviada.
    expect(momentoDaTela(ler({ ...escrever, momento: 'palavras:1', tentativa: 1 }))).not.toBe(
      pedida,
    );
  });

  it('Funções secretas: guarda o "já vi" da distribuição, só até o host saber (RF-07.8)', () => {
    const tela = (visto: boolean) =>
      ler({
        tela: 'funcoes-secretas',
        nome: 'Bia',
        distribuicao: 3,
        fase: { tipo: 'ver', funcao: 'Vidente', visto, prontos: false },
      });
    expect(momentoDaTela(tela(false))).toBe('funcoes-secretas:3');
    expect(momentoDaTela(tela(true))).toBeNull();
    expect(continuaSemHost(tela(true))).toBe(true);
  });

  it('Quem sou eu?: o "Passar a vez" vale só para a vez que a pessoa via (QSE-07.11)', () => {
    const tela = (jogada?: number) =>
      ler({
        tela: 'quem-sou-eu',
        nome: 'Bia',
        fase: {
          tipo: 'jogo',
          vez: { id: 2, name: 'Bia' },
          minhaVez: true,
          naRoda: [],
          acertaram: [],
          jogada,
        },
      });
    expect(momentoDaTela(tela(3))).toBe('quem-sou-eu:vez:3');
    expect(momentoDaTela(tela())).toBeNull();
    const jogada = { momento: 'quem-sou-eu:vez:3', dados: {}, em: 0 };
    expect(aoReceberTela(jogada, tela(3))).toBe('reenviar');
    expect(aoReceberTela(jogada, tela(6))).toBe('largar');
  });

  it('Stop: guarda o "Stop!" e as respostas finais da rodada (STP-05)', () => {
    const tela = (fase: Record<string, unknown>) =>
      ler({
        tela: 'stop',
        nome: 'Bia',
        momento: '7:2:A',
        rodada: 2,
        rodadas: null,
        letra: 'A',
        categorias: ['Nome'],
        placar: [],
        fase,
      });
    const escrever = tela({ tipo: 'escrever', restanteMs: null, respostas: [''] });
    expect(momentoDaTela(escrever)).toBe('stop:7:2:A:escrever');
    expect(momentoDaTela(tela({ tipo: 'entregar', respostas: ['Ana'] }))).toBe(
      'stop:7:2:A:entregar',
    );
    const esperar = tela({ tipo: 'esperar', pergunta: true });
    expect(momentoDaTela(esperar)).toBeNull();
    expect(continuaSemHost(esperar)).toBe(true);
  });

  it('reenvia na mesma decisão, larga quando o jogo segue e mantém na espera', () => {
    const jogada = { momento: 'meu-top-5:4:1:guess', dados: {}, em: 0 };
    expect(aoReceberTela(jogada, top5(1, palpite))).toBe('reenviar');
    expect(aoReceberTela(jogada, top5(2, palpite))).toBe('largar');
    expect(aoReceberTela(jogada, ler({ tela: 'espera', nome: 'Bia' }))).toBe('manter');
    expect(aoReceberTela(jogada, ler({ tela: 'nome', jogadores: [] }))).toBe('largar');
  });

  it('o host recusa a jogada de outra partida ou rodada e aceita a de uma página anterior', () => {
    expect(doMomento({ momento: '1:2' }, '1:2')).toBe(true);
    expect(doMomento({ momento: '1:1' }, '1:2')).toBe(false);
    expect(doMomento({}, '1:2')).toBe(true);
    expect(doMomento(null, '1:2')).toBe(false);
  });

  it('lê a jogada guardada na página e ignora dados inválidos', () => {
    const jogada = { momento: 'x', dados: { a: 1 }, em: 5 };
    expect(lerJogadaGuardada(JSON.stringify(jogada))).toEqual(jogada);
    for (const texto of [null, '', '{', '{}', 'null', '{"momento":"x","dados":[],"em":1}']) {
      expect(lerJogadaGuardada(texto)).toBeNull();
    }
  });
});
