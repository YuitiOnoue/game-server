import {
  LOBBY_VAZIO,
  aparelhoDe,
  vincular,
  comConectados,
  comJogadores,
  desligar,
  faltaNaSala,
  entrou,
  escolhendo,
  jogadoresVinculados,
  restaurarLobby,
  lerAcaoConvidado,
  lerTelaConvidado,
  saiu,
  situacao,
  soltar,
  telaDoLobby,
  todosConectados,
  type JogadorLobby,
} from './lobby';

const ANA: JogadorLobby = { id: 1, name: 'Ana' };
const BIA: JogadorLobby = { id: 2, name: 'Bia' };
const CAIO: JogadorLobby = { id: 3, name: 'Caio' };
const JOGADORES = [ANA, BIA, CAIO];

describe('lobby da sala online (RF-14.4 a RF-14.6)', () => {
  it('aparelho entra e vê os nomes livres para escolher ou digitar um novo', () => {
    let lobby = entrou(LOBBY_VAZIO, 'a1');
    expect(telaDoLobby(lobby, 'a1', JOGADORES)).toEqual({ tela: 'nome', jogadores: JOGADORES });
    expect(escolhendo(lobby)).toBe(1);

    lobby = vincular(lobby, 'a1', 2, JOGADORES);
    expect(telaDoLobby(lobby, 'a1', JOGADORES)).toEqual({
      tela: 'espera',
      nome: 'Bia',
      editarNome: true,
    });
    expect(situacao(lobby, 2)).toBe('conectado');
    expect(situacao(lobby, 1)).toBe('sem-aparelho');
    expect(escolhendo(lobby)).toBe(0);
  });

  it('uma partida online pede a sala conectada e um convidado nela (RF-14.16)', () => {
    const ids = JOGADORES.map((p) => p.id);
    const sala = { conexao: 'conectada', hostId: 1, lobby: LOBBY_VAZIO };
    expect(faltaNaSala(null, ids)).toBe('sala');
    expect(faltaNaSala({ ...sala, conexao: 'conectando' }, ids)).toBe('conexao');
    expect(faltaNaSala(sala, ids)).toBe('convidado');
    const lobby = vincular(entrou(LOBBY_VAZIO, 'a1'), 'a1', 2, JOGADORES);
    expect(faltaNaSala({ ...sala, lobby }, ids)).toBeNull();
    // Quem entrou e caiu não conta, nem quem saiu da sessão.
    expect(faltaNaSala({ ...sala, lobby: saiu(lobby, 'a1') }, ids)).toBe('convidado');
    expect(faltaNaSala({ ...sala, lobby }, [1, 3])).toBe('convidado');
  });

  it('o host não vincula um id repetido ou inexistente', () => {
    let lobby = entrou(entrou(LOBBY_VAZIO, 'a1'), 'a2');
    lobby = vincular(lobby, 'a1', 1, JOGADORES);
    expect(telaDoLobby(lobby, 'a2', JOGADORES, 'Nome repetido')).toEqual({
      tela: 'nome',
      jogadores: [BIA, CAIO],
      erro: 'Nome repetido',
    });
    expect(vincular(lobby, 'a2', 1, JOGADORES)).toBe(lobby);
    expect(vincular(lobby, 'a2', 99, JOGADORES)).toBe(lobby);
  });

  it('aparelho já ligado não troca de jogador', () => {
    const lobby = vincular(entrou(LOBBY_VAZIO, 'a1'), 'a1', 1, JOGADORES);
    expect(vincular(lobby, 'a1', 2, JOGADORES)).toBe(lobby);
  });

  it('aparelho que cai continua ligado e volta como o mesmo jogador (RF-14.9)', () => {
    let lobby = vincular(entrou(LOBBY_VAZIO, 'a1'), 'a1', 3, JOGADORES);
    lobby = saiu(lobby, 'a1');
    expect(situacao(lobby, 3)).toBe('caiu');
    lobby = entrou(lobby, 'a1');
    expect(situacao(lobby, 3)).toBe('conectado');
    expect(entrou(lobby, 'a1')).toBe(lobby);
  });

  it('nao-sou solta o jogador e ele volta para a lista (RF-14.4)', () => {
    const lobby = vincular(entrou(LOBBY_VAZIO, 'a1'), 'a1', 1, JOGADORES);
    const solto = soltar(lobby, 'a1');
    expect(situacao(solto, 1)).toBe('sem-aparelho');
    expect(solto.conectados).toEqual(['a1']);
    expect(telaDoLobby(solto, 'a1', JOGADORES)).toEqual({ tela: 'nome', jogadores: JOGADORES });
    expect(soltar(solto, 'a1')).toBe(solto);
  });

  it('host desliga o aparelho e o jogador fica livre (RF-14.4)', () => {
    let lobby = vincular(entrou(LOBBY_VAZIO, 'a1'), 'a1', 1, JOGADORES);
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
    lobby = vincular(lobby, 'a1', 1, JOGADORES);
    lobby = vincular(lobby, 'a2', 2, JOGADORES);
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
    expect(lerAcaoConvidado({ acao: 'entrar', nome: 'Ana', jogador: 3 })).toEqual({
      acao: 'entrar',
      nome: 'Ana',
    });
    expect(lerAcaoConvidado({ acao: 'entrar', nome: 3 })).toBeNull();
    expect(lerAcaoConvidado({ acao: 'sou', jogador: 3 })).toEqual({ acao: 'sou', jogador: 3 });
    expect(lerAcaoConvidado({ acao: 'renomear', nome: 'Ana' })).toEqual({
      acao: 'renomear',
      nome: 'Ana',
    });
    expect(lerAcaoConvidado({ acao: 'renomear' })).toBeNull();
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
    const recusado = { tela: 'espera', nome: 'Ana', editarNome: true, erro: 'X' };
    expect(lerTelaConvidado(recusado)).toEqual(recusado);
    expect(
      lerTelaConvidado({ tela: 'nome', jogadores: [{ id: 2, name: 'Bia', cor: 1 }], erro: 'X' }),
    ).toEqual({ tela: 'nome', jogadores: [{ id: 2, name: 'Bia', cor: 1 }], erro: 'X' });
    expect(lerTelaConvidado({ tela: 'nome' })).toEqual({ tela: 'nome', jogadores: [] });
    expect(lerTelaConvidado({ tela: 'nome', erro: 3 })).toBeNull();
    expect(lerTelaConvidado({ tela: 'nome', jogadores: [{ id: '2', name: 'Bia' }] })).toBeNull();
    // Host com app antigo: a lista chega, mas sem o campo de nome novo.
    expect(lerTelaConvidado({ tela: 'escolher', jogadores: [{ id: 2, name: 'Bia' }] })).toEqual({
      tela: 'nome',
      jogadores: [{ id: 2, name: 'Bia' }],
      soLista: true,
    });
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
  const lobby = vincular(entrou(LOBBY_VAZIO, 'a'), 'a', BIA.id, JOGADORES);
  const queda = saiu(lobby, 'a');
  expect(jogadoresVinculados(queda)).toEqual([BIA.id]);
  expect(jogadoresVinculados(desligar(queda, 'a'))).toEqual([]);
});

test('só diz que todos estão conectados com cada jogador no próprio aparelho (RF-14.5)', () => {
  const host = ANA.id;
  let lobby = vincular(entrou(LOBBY_VAZIO, 'b'), 'b', BIA.id, JOGADORES);
  expect(todosConectados(lobby, host, [ANA.id, BIA.id])).toBe(true);
  expect(todosConectados(lobby, host, [ANA.id, BIA.id, CAIO.id])).toBe(false);
  expect(todosConectados(lobby, host, [])).toBe(false);
  lobby = saiu(lobby, 'b');
  expect(todosConectados(lobby, host, [ANA.id, BIA.id])).toBe(false);
});
