import {
  LOBBY_VAZIO,
  aparelhoDe,
  aplicarAcao,
  comConectados,
  comJogadores,
  desligar,
  entrou,
  escolhendo,
  jogadoresLivres,
  jogadoresVinculados,
  restaurarLobby,
  lerAcaoConvidado,
  lerTelaConvidado,
  saiu,
  situacao,
  telaDoLobby,
  type JogadorLobby,
} from './lobby';

const ANA: JogadorLobby = { id: 1, name: 'Ana' };
const BIA: JogadorLobby = { id: 2, name: 'Bia' };
const CAIO: JogadorLobby = { id: 3, name: 'Caio' };
const JOGADORES = [ANA, BIA, CAIO];

describe('lobby da sala online (RF-14.4 a RF-14.6)', () => {
  it('aparelho entra e escolhe um nome livre', () => {
    let lobby = entrou(LOBBY_VAZIO, 'a1');
    expect(telaDoLobby(lobby, 'a1', JOGADORES)).toEqual({ tela: 'escolher', jogadores: JOGADORES });
    expect(escolhendo(lobby)).toBe(1);

    lobby = aplicarAcao(lobby, 'a1', { acao: 'sou', jogador: 2 }, JOGADORES);
    expect(telaDoLobby(lobby, 'a1', JOGADORES)).toEqual({ tela: 'espera', nome: 'Bia' });
    expect(situacao(lobby, 2)).toBe('conectado');
    expect(situacao(lobby, 1)).toBe('sem-aparelho');
    expect(escolhendo(lobby)).toBe(0);
  });

  it('nome já ligado a outro aparelho não aparece nem pode ser escolhido', () => {
    let lobby = entrou(entrou(LOBBY_VAZIO, 'a1'), 'a2');
    lobby = aplicarAcao(lobby, 'a1', { acao: 'sou', jogador: 1 }, JOGADORES);
    expect(jogadoresLivres(lobby, JOGADORES)).toEqual([BIA, CAIO]);
    expect(telaDoLobby(lobby, 'a2', JOGADORES)).toEqual({
      tela: 'escolher',
      jogadores: [BIA, CAIO],
    });
    expect(aplicarAcao(lobby, 'a2', { acao: 'sou', jogador: 1 }, JOGADORES)).toBe(lobby);
    expect(aplicarAcao(lobby, 'a2', { acao: 'sou', jogador: 99 }, JOGADORES)).toBe(lobby);
  });

  it('aparelho já ligado não troca de nome sem "não sou eu"', () => {
    let lobby = aplicarAcao(
      entrou(LOBBY_VAZIO, 'a1'),
      'a1',
      { acao: 'sou', jogador: 1 },
      JOGADORES,
    );
    expect(aplicarAcao(lobby, 'a1', { acao: 'sou', jogador: 2 }, JOGADORES)).toBe(lobby);
    lobby = aplicarAcao(lobby, 'a1', { acao: 'nao-sou' }, JOGADORES);
    expect(situacao(lobby, 1)).toBe('sem-aparelho');
    expect(telaDoLobby(lobby, 'a1', JOGADORES).tela).toBe('escolher');
  });

  it('aparelho que cai continua ligado e volta como o mesmo jogador (RF-14.9)', () => {
    let lobby = aplicarAcao(
      entrou(LOBBY_VAZIO, 'a1'),
      'a1',
      { acao: 'sou', jogador: 3 },
      JOGADORES,
    );
    lobby = saiu(lobby, 'a1');
    expect(situacao(lobby, 3)).toBe('caiu');
    expect(jogadoresLivres(lobby, JOGADORES)).toEqual([ANA, BIA]);
    lobby = entrou(lobby, 'a1');
    expect(situacao(lobby, 3)).toBe('conectado');
    expect(entrou(lobby, 'a1')).toBe(lobby);
  });

  it('host desliga o aparelho e o jogador fica livre (RF-14.4)', () => {
    let lobby = aplicarAcao(
      entrou(LOBBY_VAZIO, 'a1'),
      'a1',
      { acao: 'sou', jogador: 1 },
      JOGADORES,
    );
    expect(aparelhoDe(lobby, 1)).toBe('a1');
    lobby = desligar(lobby, 'a1');
    expect(aparelhoDe(lobby, 1)).toBeUndefined();
    expect(lobby.conectados).toEqual([]);
  });

  it('host que volta recebe a lista de conectados', () => {
    const lobby = comConectados(LOBBY_VAZIO, ['a1', 'a2', 'a1']);
    expect(lobby.conectados).toEqual(['a1', 'a2']);
  });

  it('jogador removido da sessão solta o aparelho', () => {
    let lobby = entrou(entrou(LOBBY_VAZIO, 'a1'), 'a2');
    lobby = aplicarAcao(lobby, 'a1', { acao: 'sou', jogador: 1 }, JOGADORES);
    lobby = aplicarAcao(lobby, 'a2', { acao: 'sou', jogador: 2 }, JOGADORES);
    const semMudanca = comJogadores(lobby, JOGADORES);
    expect(semMudanca.lobby).toBe(lobby);
    expect(semMudanca.soltos).toEqual([]);
    const { lobby: depois, soltos } = comJogadores(lobby, [BIA, CAIO]);
    expect(soltos).toEqual(['a1']);
    expect(situacao(depois, 2)).toBe('conectado');
    expect(aparelhoDe(depois, 1)).toBeUndefined();
  });
});

describe('mensagens do lobby', () => {
  it('lê o pedido do convidado', () => {
    expect(lerAcaoConvidado({ acao: 'sou', jogador: 3 })).toEqual({ acao: 'sou', jogador: 3 });
    expect(lerAcaoConvidado({ acao: 'nao-sou' })).toEqual({ acao: 'nao-sou' });
    expect(lerAcaoConvidado({ acao: 'sou', jogador: '3' })).toBeNull();
    expect(lerAcaoConvidado({ acao: 'outra' })).toBeNull();
    expect(lerAcaoConvidado(null)).toBeNull();
  });

  it('lê a tela mandada pelo host', () => {
    expect(lerTelaConvidado({ tela: 'espera', nome: 'Ana' })).toEqual({
      tela: 'espera',
      nome: 'Ana',
    });
    expect(
      lerTelaConvidado({ tela: 'escolher', jogadores: [{ id: 1, name: 'Ana', x: 1 }] }),
    ).toEqual({ tela: 'escolher', jogadores: [ANA] });
    expect(
      lerTelaConvidado({ tela: 'escolher', jogadores: [{ id: 'x', name: 'Ana' }] }),
    ).toBeNull();
    expect(lerTelaConvidado({ tela: 'outra' })).toBeNull();
    expect(lerTelaConvidado('espera')).toBeNull();
  });
});

test('restaura vínculos válidos sem reservar o host para um convidado (RF-14.9)', () => {
  const lobby = restaurarLobby(
    {
      aaaaaaaaaaaa: ANA.id,
      bbbbbbbbbbbb: BIA.id,
      cccccccccccc: BIA.id,
      dddddddddddd: 999,
      invalido: CAIO.id,
    },
    JOGADORES,
    ANA.id,
  );
  expect(lobby).toEqual({ conectados: [], ligacoes: { bbbbbbbbbbbb: BIA.id } });
});

test('a queda mantém o jogador fora do passa e repassa até desligar o aparelho (IMP-10)', () => {
  const lobby = aplicarAcao(
    entrou(LOBBY_VAZIO, 'a'),
    'a',
    { acao: 'sou', jogador: BIA.id },
    JOGADORES,
  );
  const queda = saiu(lobby, 'a');
  expect(jogadoresVinculados(queda)).toEqual([BIA.id]);
  expect(jogadoresVinculados(desligar(queda, 'a'))).toEqual([]);
});
