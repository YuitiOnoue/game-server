import { availableDice, MAX_DICE_PER_TYPE, rollDice } from '../dice';
import {
  cabeNaSala,
  lerGirar,
  lerRolar,
  MAX_ANTERIORES,
  mensagemGirar,
  mensagemRolar,
  pedidoPara,
  rolagensDe,
  telaEscolhaDados,
  telaPersonagens,
  telaRolagem,
  telaRoleta,
  telaTimes,
  textoDaJogada,
  type JogadaDados,
} from './ferramentas';
import { lerTelaConvidado, type JogadorLobby } from './lobby';

const JOGADORES: JogadorLobby[] = [
  { id: 1, name: 'Ana', cor: 0 },
  { id: 2, name: 'Bia', cor: 1 },
  { id: 3, name: 'Caio' },
];

const d6 = (id: number, quem: number | null, ...values: string[]): JogadaDados => ({
  id,
  quem,
  groups: [{ label: 'd6', values, summable: true }],
  total: values.reduce((soma, v) => soma + Number(v), 0),
});

/** O que o convidado entende depois de a tela passar pela sala. */
const pelaSala = (tela: unknown) => lerTelaConvidado(JSON.parse(JSON.stringify(tela)));

describe('dados no modo online (RF-06.15)', () => {
  it('mostra a última jogada, quem rolou e as anteriores da mais recente para a mais antiga', () => {
    const jogadas = [d6(1, 1, '4'), d6(2, 2, '6', '5'), d6(3, 2, '1')];
    const daBia = telaRolagem('m', '1×d6', jogadas, 2, JOGADORES);
    expect(daBia.rolagem).toMatchObject({
      minhas: 2,
      ultima: { id: 3, quem: 'Bia', minha: true, total: 1 },
      anteriores: [
        { id: 2, quem: 'Bia', texto: 'd6: 6, 5 (soma 11)' },
        { id: 1, quem: 'Ana', texto: 'd6: 4' },
      ],
    });
    expect(telaRolagem('m', '1×d6', jogadas, 3, JOGADORES).rolagem).toMatchObject({
      minhas: 0,
      ultima: { quem: 'Bia', minha: false },
    });
    expect(pelaSala(daBia)).toEqual(daBia);
    expect(pelaSala(telaEscolhaDados('1×d6'))).toEqual(telaEscolhaDados('1×d6'));
    const vazia = telaRolagem('m', '1×d6', [], 2, JOGADORES);
    expect(pelaSala(vazia)).toEqual(vazia);
  });

  it('jogada de autor desconhecido não é de ninguém', () => {
    const { rolagem } = telaRolagem('m', '', [d6(1, null, '4')], 1, JOGADORES);
    expect(rolagem).toMatchObject({ minhas: 0, ultima: { quem: null, minha: false } });
  });

  it('leva só as cores de quem saiu no dado de jogadores', () => {
    const jogada: JogadaDados = {
      id: 1,
      quem: 1,
      groups: [{ label: 'Jogadores', values: ['Bia', 'Caio'], summable: false, playerIds: [2, 3] }],
      total: null,
    };
    expect(telaRolagem('m', '', [jogada], 1, JOGADORES).cores).toEqual({ 2: 1 });
    expect(textoDaJogada(jogada)).toBe('Jogadores: Bia, Caio');
  });

  it('guarda poucas anteriores', () => {
    const jogadas = Array.from({ length: 30 }, (_, i) => d6(i, 1, '1'));
    const { rolagem } = telaRolagem('m', '', jogadas, 1, JOGADORES);
    expect(rolagem?.anteriores.map(({ id }) => id)).toEqual(
      Array.from({ length: MAX_ANTERIORES }, (_, i) => 28 - i),
    );
    expect(rolagensDe(jogadas, 1)).toBe(30);
  });

  it('uma jogada enorme vai sem os valores, para não derrubar a sala (RF-14.13)', () => {
    const rolar = (personalizados: number): JogadaDados => {
      const dice = availableDice(
        Array.from({ length: personalizados }, (_, id) => ({
          id,
          name: `Dado ${id}`,
          faces: ['ã'.repeat(20), 'é'.repeat(20)],
        })),
        ['ã'.repeat(30), 'é'.repeat(30)],
        undefined,
        [1, 2],
      );
      const tudo = Object.fromEntries(dice.map(({ key }) => [key, MAX_DICE_PER_TYPE]));
      return { ...rollDice(tudo, dice), id: 1, quem: 1 };
    };
    const comum = telaRolagem('m', '', [rolar(2)], 1, JOGADORES);
    expect(comum.rolagem?.ultima?.groups).not.toBeNull();
    const enorme = telaRolagem('m', '', Array(10).fill(rolar(30)), 1, JOGADORES);
    expect(enorme.rolagem?.ultima?.groups).toBeNull();
    expect(enorme.rolagem?.ultima?.total).toEqual(expect.any(Number));
    expect(cabeNaSala(enorme)).toBe(true);
    expect(pelaSala(enorme)).toEqual(enorme);
  });

  it('só aceita um pedido no formato certo', () => {
    expect(lerRolar(mensagemRolar('m', 0))).toEqual({
      acao: 'dados-rolar',
      momento: 'm',
      minhas: 0,
    });
    for (const dados of [
      null,
      [],
      { acao: 'campainha', momento: 'm', minhas: 0 },
      { acao: 'dados-rolar', minhas: 0 },
      { acao: 'dados-rolar', momento: 'm', minhas: -1 },
      { acao: 'dados-rolar', momento: 'm', minhas: '0' },
    ]) {
      expect(lerRolar(dados)).toBeNull();
    }
  });
});

describe('pedir a um jogador (RF-06.17)', () => {
  it('cada aparelho sabe quem foi escolhido e quem pediu', () => {
    expect(pedidoPara(2, 2, 1, JOGADORES)).toEqual({ quem: 'Bia', meu: true, por: 'Ana' });
    expect(pedidoPara(3, 2, 1, JOGADORES)).toEqual({ quem: 'Bia', meu: false, por: 'Ana' });
    expect(pedidoPara(2, null, 1, JOGADORES)).toBeUndefined();
    // Quem saiu da sessão não prende a tela à espera dele.
    expect(pedidoPara(2, 9, 1, JOGADORES)).toBeUndefined();
  });

  it('nos dados, a última jogada vira anterior enquanto a pessoa não rola', () => {
    const jogadas = [d6(1, 1, '4'), d6(2, 2, '6')];
    const pedido = pedidoPara(2, 2, 1, JOGADORES);
    const tela = telaRolagem('m', '1×d6', jogadas, 2, JOGADORES, pedido);
    expect(tela.rolagem).toMatchObject({ minhas: 1, ultima: null, pedido });
    expect(tela.rolagem?.anteriores.map(({ id }) => id)).toEqual([2, 1]);
    expect(pelaSala(tela)).toEqual(tela);
    const { rolagem } = tela;
    expect(pelaSala({ ...tela, rolagem: { ...rolagem, pedido: { quem: 'Bia' } } })).toBeNull();
  });

  it('na roleta, o pedido e quem girou chegam ao convidado', () => {
    const base = { opcoes: [{ name: 'A' }, { name: 'B' }], restam: null };
    const pedido = { ...pedidoPara(2, 2, 1, JOGADORES)!, momento: 'm:0' };
    const pedida = telaRoleta({ ...base, giro: null, pedido }, JOGADORES);
    const girou = { quem: 'Bia', meu: false };
    const girada = telaRoleta(
      { ...base, giro: { numero: 1, index: 0, girando: false }, girou },
      JOGADORES,
    );
    for (const tela of [pedida, girada]) expect(pelaSala(tela)).toEqual(tela);
    for (const tela of [
      { ...pedida, pedido: { ...pedido, momento: 1 } },
      { ...pedida, pedido: { momento: 'm:0' } },
      { ...girada, girou: { quem: 'Bia' } },
    ]) {
      expect(pelaSala(tela)).toBeNull();
    }
  });

  it('só aceita o giro no formato certo', () => {
    expect(lerGirar(mensagemGirar('m:0'))).toEqual({ acao: 'roleta-girar', momento: 'm:0' });
    for (const dados of [null, [], { acao: 'roleta-girar' }, mensagemRolar('m', 0)]) {
      expect(lerGirar(dados)).toBeNull();
    }
  });
});

describe('telas só de leitura', () => {
  const roleta = telaRoleta(
    {
      opcoes: JOGADORES.map(({ id, name }) => ({ id, name })),
      giro: { numero: 1, index: 2, girando: true },
      restam: { faltam: 2, total: 3 },
    },
    JOGADORES,
  );
  const times = telaTimes([[{ playerId: 1, name: 'Ana' }], []], 'Força', 1, JOGADORES);
  const personagens = telaPersonagens(
    'Valorant',
    [{ playerId: 2, name: 'Bia', character: 'Jett', teamIndex: 0, repeated: false }],
    2,
    JOGADORES,
  );

  it('chegam iguais ao convidado (RF-06.16, RF-02.11, RF-16.8)', () => {
    expect(roleta.cores).toEqual({ 1: 0, 2: 1 });
    expect(times.cores).toEqual({ 1: 0 });
    for (const tela of [roleta, { ...roleta, giro: null, restam: null }, times, personagens]) {
      expect(pelaSala(tela)).toEqual(tela);
    }
  });

  it('fora do formato são ignoradas', () => {
    for (const tela of [
      { ...roleta, cores: undefined },
      { ...roleta, cores: { 1: 'azul' } },
      { ...roleta, opcoes: [{ name: 1 }] },
      { ...roleta, giro: { numero: 1, index: 3, girando: false } },
      { ...roleta, restam: {} },
      { ...times, times: [[{ name: 'Ana' }]] },
      { ...times, eu: 'Ana' },
      { ...personagens, resultados: [{ playerId: 2, name: 'Bia' }] },
      { ...personagens, lista: null },
      { ...telaEscolhaDados(''), selecao: 1 },
      { ...telaEscolhaDados(''), rolagem: { momento: 'm' } },
    ]) {
      expect(pelaSala(tela)).toBeNull();
    }
  });
});
