import { MAX_PLAYER_NAME_LENGTH } from '../session';
import {
  jogarCampainha,
  lerMensagemCampainha,
  mensagemCampainha,
  novaCampainha,
  telaCampainha,
  type CampainhaOnline,
} from './campainha';
import { lerTelaConvidado, type JogadorLobby } from './lobby';
import { bytesUtf8, MAX_BYTES_HOST, MAX_CONVIDADOS } from './protocolo';

const JOGADORES: JogadorLobby[] = [
  { id: 1, name: 'Ana', cor: 0 },
  { id: 2, name: 'Bia', cor: 1 },
  { id: 3, name: 'Caio' },
];

const apertar = (estado: CampainhaOnline, jogador: number, rodada = estado.rodada) =>
  jogarCampainha(estado, { tipo: 'apertar', jogador, rodada });

describe('campainha online (RF-19)', () => {
  it('guarda a ordem de chegada e só o primeiro toque de cada um', () => {
    let estado = novaCampainha(100);
    for (const jogador of [2, 1, 2, 3, 1]) estado = apertar(estado, jogador);
    expect(estado).toEqual({ rodada: 100, ordem: [2, 1, 3] });
  });

  it('zera para a próxima rodada e ignora o toque atrasado da anterior', () => {
    const estado = jogarCampainha(apertar(novaCampainha(100), 2), { tipo: 'zerar' });
    expect(estado).toEqual({ rodada: 101, ordem: [] });
    expect(apertar(estado, 1, 100)).toBe(estado);
    expect(apertar(estado, 1).ordem).toEqual([1]);
  });

  it('manda a mesma ordem para todos, com o lugar de cada um', () => {
    const estado = apertar(apertar(novaCampainha(100), 2), 1);
    const ordem = [JOGADORES[1], JOGADORES[0]];
    expect(telaCampainha(estado, 2, JOGADORES)).toMatchObject({ nome: 'Bia', ordem, posicao: 1 });
    expect(telaCampainha(estado, 1, JOGADORES)).toMatchObject({ nome: 'Ana', ordem, posicao: 2 });
    expect(telaCampainha(estado, 3, JOGADORES)).toMatchObject({ ordem, posicao: null });
    expect(telaCampainha(estado, 9, JOGADORES)).toBeNull();
  });

  it('mantém o lugar de quem saiu da sessão', () => {
    const estado = apertar(apertar(novaCampainha(100), 2), 1);
    const tela = telaCampainha(estado, 1, [JOGADORES[0]]);
    expect(tela?.ordem.map(({ name }) => name)).toEqual(['Jogador removido', 'Ana']);
    expect(tela?.posicao).toBe(2);
  });

  it('lê a própria mensagem e recusa as inválidas (RF-14.13)', () => {
    expect(lerMensagemCampainha(mensagemCampainha(100))).toEqual({
      acao: 'campainha',
      rodada: 100,
    });
    for (const dados of [
      null,
      'x',
      {},
      { acao: 'campainha' },
      { acao: 'campainha', rodada: '1' },
      { acao: 'votar', rodada: 1 },
    ]) {
      expect(lerMensagemCampainha(dados)).toBeNull();
    }
  });

  it('o convidado lê a tela recebida e recusa a fora do formato', () => {
    const tela = telaCampainha(apertar(novaCampainha(100), 2), 2, JOGADORES)!;
    expect(lerTelaConvidado(JSON.parse(JSON.stringify(tela)))).toEqual(tela);
    for (const errada of [
      { nome: 1 },
      { rodada: 'x' },
      { ordem: null },
      { ordem: [{ id: 2 }] },
      { ordem: [null] },
      { posicao: 2 },
      { posicao: undefined },
    ]) {
      expect(lerTelaConvidado({ ...tela, ...errada })).toBeNull();
    }
  });

  it('cabe numa mensagem com a sala cheia (RF-14.13)', () => {
    const todos = Array.from({ length: MAX_CONVIDADOS + 1 }, (_, id) => ({
      id,
      name: 'ç'.repeat(MAX_PLAYER_NAME_LENGTH),
      cor: id,
    }));
    const cheia = todos.reduce((estado, { id }) => apertar(estado, id), novaCampainha(Date.now()));
    const dados = telaCampainha(cheia, 0, todos);
    const mensagem = JSON.stringify({ t: 'para', aparelho: 'a'.repeat(12), dados });
    expect(bytesUtf8(mensagem)).toBeLessThan(MAX_BYTES_HOST);
  });
});
