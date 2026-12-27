/** @jest-environment node */
import { AppState } from 'react-native';

import { lerTelaConvidado } from '../domain/online/lobby';
import { FECHAMENTO, PING, PONG } from '../domain/online/protocolo';
import { addOnlineGuest, PlayerValidationError, renamePlayer } from '../db/sessions-repository';
import { hasRunningGame } from '../db/session-transfer';
import type { AppDatabase } from '../db/types';
import { registroHost } from './registro-host';
import { SalaHost } from './sala-host';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));
jest.mock('../db/sessions-repository', () => ({
  sessionByIdQuery: () => ({ get: () => ({ status: 'open' }) }),
  renamePlayer: jest.fn(),
  addOnlineGuest: jest.fn(),
  PlayerValidationError: class extends Error {
    code?: string;
    constructor(...args: string[]) {
      super(args[0]);
      this.code = args[1];
    }
  },
}));
jest.mock('../db/session-transfer', () => ({
  hasRunningGame: jest.fn(() => false),
  exportSession: () => ({ banco: 1, tabelas: {} }),
}));
jest.mock('./registro-host', () => ({
  registroHost: { getItemSync: jest.fn(), setItemSync: jest.fn(), removeItemSync: jest.fn() },
}));

class Socket {
  static OPEN = 1;
  static made: Socket[] = [];
  readyState = 0;
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: (event: { code: number }) => void;
  send = jest.fn();
  close = jest.fn();

  constructor() {
    Socket.made.push(this);
  }

  confirm() {
    this.readyState = Socket.OPEN;
    this.onopen?.();
    this.onmessage?.({ data: JSON.stringify({ t: 'pronto-host', aparelhos: [] }) });
  }
}

describe('reconexão do host (RF-14.9)', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket')!;
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch')!;
  beforeEach(() => {
    jest.useFakeTimers();
    Socket.made = [];
    Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: Socket });
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: jest.fn().mockResolvedValue({
        status: 201,
        json: async () => ({ codigo: 'ABCDE', chaveHost: 'a'.repeat(32) }),
      }),
    });
    jest.mocked(AppState.addEventListener).mockClear();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    Object.defineProperty(globalThis, 'WebSocket', original);
    Object.defineProperty(globalThis, 'fetch', originalFetch);
  });

  it('volta ao primeiro plano com uma conexão, ignora eventos antigos e interrompe o ping', async () => {
    const sala = new SalaHost();
    const jogadores = [{ id: 1, name: 'Ana' }];
    await expect(sala.abrir({} as AppDatabase, 1, jogadores, 1)).resolves.toBe(true);

    const old = Socket.made[0];
    old.confirm();
    old.onclose?.({ code: 1006 });
    const appState = jest.mocked(AppState.addEventListener).mock.calls[0][1];
    appState('active');
    appState('active');
    jest.advanceTimersByTime(1000);
    expect(Socket.made).toHaveLength(2);

    old.send.mockClear();
    old.onopen?.();
    old.onclose?.({ code: FECHAMENTO.encerrada });
    expect(old.send).not.toHaveBeenCalled();

    const current = Socket.made[1];
    current.confirm();
    jest.advanceTimersByTime(25000);
    expect(current.send.mock.calls.filter(([message]) => message === PING)).toHaveLength(1);

    current.onclose?.({ code: FECHAMENTO.encerrada });
    appState('active');
    jest.advanceTimersByTime(50000);
    expect(Socket.made).toHaveLength(2);
    expect(current.send.mock.calls.filter(([message]) => message === PING)).toHaveLength(1);
    expect(sala.getSnapshot()).toMatchObject({ fase: 'fechada', motivo: 'encerrada' });
  });

  it('ao voltar, troca a conexão que parece aberta e não responde', async () => {
    const sala = new SalaHost();
    await sala.abrir({} as AppDatabase, 1, [{ id: 1, name: 'Ana' }], 1);
    const dead = Socket.made[0];
    dead.confirm();
    const appState = jest.mocked(AppState.addEventListener).mock.calls[0][1];
    appState('active');
    dead.onmessage?.({ data: PONG });
    jest.advanceTimersByTime(3000);
    expect(Socket.made).toHaveLength(1);

    appState('active');
    jest.advanceTimersByTime(3000);
    expect(dead.close).toHaveBeenCalledTimes(1);
    expect(sala.getSnapshot()).toMatchObject({ conexao: 'reconectando' });
    // A sala fecha a antiga como substituída: isso não encerra a sala do host.
    dead.onclose?.({ code: FECHAMENTO.substituida });
    Socket.made[1].confirm();
    expect(sala.getSnapshot()).toMatchObject({ fase: 'aberta', conexao: 'conectada' });
    sala.fechar();
  });

  describe('passar o host (RF-14.15)', () => {
    const ANA = '0123456789ab';
    const BIA = 'ba9876543210';
    const PROVISORIA = 'd'.repeat(32);
    const db = {} as AppDatabase;
    const jogadores = [
      { id: 1, name: 'Caio' },
      { id: 2, name: 'Ana' },
      { id: 3, name: 'Bia' },
    ];

    /** Sala de Caio com Ana e Bia conectadas. */
    async function abrir() {
      const sala = new SalaHost();
      await sala.abrir(db, 1, jogadores, 1);
      const socket = Socket.made.at(-1)!;
      const receber = (mensagem: object) => socket.onmessage?.({ data: JSON.stringify(mensagem) });
      const de = (aparelho: string, dados: object) => receber({ t: 'de', aparelho, dados });
      socket.confirm();
      for (const [aparelho, jogador] of [
        [ANA, 2],
        [BIA, 3],
      ] as const) {
        receber({ t: 'entrou', aparelho });
        de(aparelho, { acao: 'sou', jogador });
      }
      const enviadas = () =>
        socket.send.mock.calls.map(([texto]) => (texto === PING ? {} : JSON.parse(texto)));
      const paraAna = () =>
        enviadas()
          .filter((m) => m.t === 'para' && m.aparelho === ANA)
          .map((m) => m.dados);
      return { sala, socket, receber, de, paraAna, enviadas };
    }

    it('o convidado troca só o próprio nome, e só entre as partidas (RF-14.4)', async () => {
      const { sala, de, receber, paraAna } = await abrir();
      const renomear = jest.mocked(renamePlayer);
      renomear.mockClear();
      de(ANA, { acao: 'renomear', nome: ' Ana  Luísa ', jogador: 3 });
      expect(renomear).toHaveBeenCalledWith(db, 1, 2, ' Ana  Luísa ');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'espera', nome: 'Ana Luísa' });
      expect(paraAna().at(-1)).not.toHaveProperty('erro');

      renomear.mockImplementationOnce(() => {
        throw new PlayerValidationError('Repetido', 'duplicate');
      });
      de(ANA, { acao: 'renomear', nome: 'Caio' });
      expect(paraAna().at(-1)).toMatchObject({
        tela: 'espera',
        nome: 'Ana Luísa',
        erro: 'Já tem um jogador com esse nome.',
      });

      // Entre partidas do Impostor, a espera mostra o placar.
      const placar = { tela: 'impostor-placar' as const, scores: [], nome: 'Ana Luísa' };
      sala.definirJogo(1, { leitura: 'placar', telaDe: () => placar });
      de(ANA, { acao: 'renomear', nome: 'Ana' });
      expect(renomear).toHaveBeenCalledTimes(3);

      sala.definirJogo(1, {
        telaDe: () => ({ tela: 'campainha', nome: 'Ana', rodada: 1, ordem: [], posicao: null }),
      });
      de(ANA, { acao: 'renomear', nome: 'Outra' });
      // Aparelho sem jogador também não renomeia ninguém.
      receber({ t: 'entrou', aparelho: 'cccccccccccc' });
      de('cccccccccccc', { acao: 'renomear', nome: 'Outra' });
      expect(renomear).toHaveBeenCalledTimes(3);
    });

    it('quem espera vê o jogo escolhido, e um jogo começado vale mais (RF-14.17)', async () => {
      const { sala, receber, paraAna } = await abrir();
      sala.definirEscolhido(2, 'stop');
      expect(paraAna().at(-1)).not.toHaveProperty('jogo');
      sala.definirEscolhido(1, 'stop');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'espera', jogo: 'stop' });
      const enviadas = paraAna().length;
      sala.definirEscolhido(1, 'stop');
      expect(paraAna()).toHaveLength(enviadas);

      // Quem recarrega recebe a escolha de novo.
      receber({ t: 'saiu', aparelho: ANA });
      receber({ t: 'entrou', aparelho: ANA });
      expect(paraAna()).toHaveLength(enviadas + 1);
      expect(paraAna().at(-1)).toMatchObject({ jogo: 'stop' });

      // Entre partidas do Impostor, a espera é a tela do placar.
      const placar = { tela: 'impostor-placar' as const, scores: [] };
      sala.definirJogo(1, { leitura: 'placar', telaDe: () => placar });
      expect(paraAna().at(-1)).toMatchObject({ tela: 'impostor-placar', jogo: 'stop' });

      sala.definirAndamento(1, () => ({ tipo: 'partida', participa: false }));
      expect(paraAna().at(-1)).not.toHaveProperty('jogo');
      sala.definirAndamento(1, () => null);
      expect(paraAna().at(-1)).toMatchObject({ jogo: 'stop' });
      sala.definirEscolhido(1, null);
      expect(paraAna().at(-1)).not.toHaveProperty('jogo');
      sala.fechar();
    });

    it('quem espera vê os times do último sorteio, e um jogo começado os esconde (RF-02.11)', async () => {
      const { sala, paraAna } = await abrir();
      const times = [[{ playerId: 1, name: 'Ana' }], [{ playerId: 2, name: 'Bia' }]];
      sala.definirSorteio(2, times);
      expect(paraAna().at(-1)).not.toHaveProperty('sorteio');
      sala.definirSorteio(1, times);
      expect(paraAna().at(-1)).toMatchObject({ tela: 'espera', sorteio: { tela: 'times', times } });
      expect(lerTelaConvidado(paraAna().at(-1))).toEqual(paraAna().at(-1));
      sala.definirAndamento(1, () => ({ tipo: 'partida', participa: true }));
      expect(paraAna().at(-1)).not.toHaveProperty('sorteio');
      sala.definirAndamento(1, () => null);
      // Um sorteio que não cabe na mensagem fica só no celular do host.
      sala.definirSorteio(1, [[{ playerId: 1, name: 'A'.repeat(40_000) }]]);
      expect(paraAna().at(-1)).toMatchObject({ tela: 'espera' });
      expect(paraAna().at(-1)).not.toHaveProperty('sorteio');
      sala.fechar();
    });

    it('a ferramenta aberta fica na frente da partida e atrás dos jogos (RF-14.12)', async () => {
      const { sala, paraAna } = await abrir();
      const roleta = {
        tela: 'roleta' as const,
        opcoes: [],
        giro: null,
        restam: null,
        cores: {},
      };
      const dados = { tela: 'dados' as const, selecao: '', rolagem: null, cores: {} };
      const campainha = {
        tela: 'campainha' as const,
        nome: 'Ana',
        rodada: 1,
        ordem: [],
        posicao: null,
      };
      const naTela = () => paraAna().at(-1);
      sala.definirJogo(1, { leitura: 'ferramenta', telaDe: () => roleta }, 'a');
      sala.definirJogo(1, { leitura: 'placar', telaDe: () => campainha }, 'placar');
      expect(naTela()).toMatchObject({ tela: 'roleta' });
      // A última que abriu é a que está na frente no host.
      sala.definirJogo(1, { leitura: 'ferramenta', telaDe: () => dados }, 'b');
      expect(naTela()).toMatchObject({ tela: 'dados' });
      sala.definirJogo(1, { telaDe: () => campainha }, 'jogo');
      expect(naTela()).toMatchObject({ tela: 'campainha' });
      sala.definirJogo(1, null, 'jogo');
      sala.definirJogo(1, null, 'b');
      expect(naTela()).toMatchObject({ tela: 'roleta' });
      sala.fechar();
    });

    it('um aparelho em laço não enche a sessão de jogadores (RF-14.13)', async () => {
      const { de, receber, enviadas } = await abrir();
      const criar = jest.mocked(addOnlineGuest);
      criar.mockClear();
      let id = 10;
      criar.mockImplementation((_db, _sessao, name) => ({ id: ++id, name, cor: 0 }));
      const laco = (aparelho: string, vezes: number) => {
        receber({ t: 'entrou', aparelho });
        for (let i = 0; i < vezes; i++) {
          de(aparelho, { acao: 'entrar', nome: `${aparelho}-${i}` });
          de(aparelho, { acao: 'nao-sou' });
        }
      };
      laco('cccccccccccc', 8);
      expect(criar).toHaveBeenCalledTimes(5);
      de('cccccccccccc', { acao: 'entrar', nome: 'Outro' });
      expect(enviadas().at(-1).dados).toMatchObject({
        tela: 'nome',
        erro: expect.stringContaining('Muitos nomes novos'),
      });
      // Trocar de aparelho também tem limite, e escolher da lista continua valendo.
      for (let i = 0; i < 15; i++) laco(i.toString(16).padStart(12, '0'), 5);
      expect(criar).toHaveBeenCalledTimes(50);
      de('cccccccccccc', { acao: 'sou', jogador: 11 });
      const doAparelho = enviadas().filter((m) => m.aparelho === 'cccccccccccc');
      expect(doAparelho.at(-1).dados).toMatchObject({ tela: 'espera' });
    });

    it('Funções secretas cedem o aparelho a outro jogo e voltam depois dele (RF-07.8)', async () => {
      const { sala, paraAna } = await abrir();
      const funcoes = {
        tela: 'funcoes-secretas' as const,
        nome: 'Ana',
        distribuicao: 1,
        fase: { tipo: 'ver' as const, funcao: 'Vidente', visto: true, prontos: true },
      };
      const placar = { tela: 'impostor-placar' as const, scores: [], nome: 'Ana' };
      sala.definirJogo(1, { leitura: 'placar', telaDe: () => placar }, 'placar');
      sala.definirJogo(1, { cede: true, telaDe: () => funcoes }, 'funcoes');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'funcoes-secretas' });
      sala.definirJogo(1, { telaDe: () => ({ tela: 'espera', nome: 'Outro jogo' }) });
      expect(paraAna().at(-1)).toMatchObject({ tela: 'espera' });
      sala.definirJogo(1, null);
      expect(paraAna().at(-1)).toMatchObject({ tela: 'funcoes-secretas' });
    });

    it('a colocação de um jogo que acabou dá lugar à ferramenta e volta depois (QSE-07.1)', async () => {
      const { sala, paraAna } = await abrir();
      const placar = { tela: 'impostor-placar' as const, scores: [], nome: 'Ana' };
      const ferramenta = { tela: 'espera' as const, nome: 'Ferramenta' };
      sala.definirJogo(1, { leitura: 'colocacao', telaDe: () => placar }, 'quem-sou-eu');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'impostor-placar' });
      sala.definirJogo(1, { leitura: 'ferramenta', telaDe: () => ferramenta }, 'roleta');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'espera' });
      sala.definirJogo(1, null, 'roleta');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'impostor-placar' });

      const vez = { tela: 'palavras-espera' as const, nome: 'Ana', quem: { id: 9, name: 'Bia' } };
      const partida = {
        tela: 'partida-compartilhada' as const,
        title: 'Partida livre',
        turn: 'Ana',
        scores: [],
        timer: null,
      };
      sala.definirJogo(1, { leitura: 'vez', telaDe: () => vez }, 'palavras-espera');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'palavras-espera' });
      sala.definirJogo(1, { leitura: 'partida', telaDe: () => partida }, 'partida');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'partida-compartilhada' });
      sala.definirJogo(1, null, 'partida');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'palavras-espera' });
      sala.definirJogo(1, null, 'palavras-espera');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'impostor-placar' });
    });

    it('mostra a vez de Palavras depois da partida aberta e antes do placar (RF-08.12)', async () => {
      const { sala, paraAna } = await abrir();
      const partida = {
        tela: 'partida-compartilhada' as const,
        title: 'Mímica',
        turn: 'Ana',
        scores: [],
        timer: null,
      };
      const vez = {
        tela: 'palavras-espera' as const,
        nome: 'Ana',
        quem: { id: 9, name: 'Bia' },
      };
      const placar = { tela: 'impostor-placar' as const, scores: [], nome: 'Ana' };
      sala.definirJogo(1, { leitura: 'placar', telaDe: () => placar }, 'placar');
      sala.definirJogo(1, { leitura: 'vez', telaDe: () => vez }, 'palavras-espera');
      expect(paraAna().at(-1)).toMatchObject({ tela: 'palavras-espera' });
      sala.definirJogo(1, { leitura: 'partida', telaDe: () => partida });
      // RF-14.14: o dono do aparelho vai junto de toda tela, até das que não têm nome.
      expect(paraAna().at(-1)).toMatchObject({ tela: 'partida-compartilhada', nome: 'Ana' });
    });

    it('convida, manda a sessão só depois do aceite e vira convidado quando o outro assume', async () => {
      const { sala, socket, de, receber, paraAna, enviadas } = await abrir();
      sala.convidarParaHost(ANA);
      expect(paraAna().at(-1)).toMatchObject({ tela: 'passar-host', nome: 'Ana' });
      expect(JSON.stringify(paraAna())).not.toContain('a'.repeat(32));

      // Só vale a resposta de quem foi chamado.
      de(BIA, { acao: 'host', resposta: 'aceitar' });
      expect(sala.getSnapshot()).toMatchObject({ passagem: { fase: 'convite' } });

      de(ANA, { acao: 'host', resposta: 'aceitar' });
      expect(sala.getSnapshot()).toMatchObject({ passagem: { fase: 'enviando' } });
      expect(enviadas().at(-1)).toEqual({ t: 'convite-host' });
      receber({ t: 'convite-host', chave: PROVISORIA });
      expect(JSON.stringify(enviadas().slice(1))).not.toContain('a'.repeat(32));
      expect(JSON.parse(paraAna().at(-1).parteSessao.texto)).toEqual({
        chave: PROVISORIA,
        hostId: 2,
        ligacoes: { [BIA]: 3 },
        sessao: { banco: 1, tabelas: {} },
      });

      receber({ t: 'saiu', aparelho: ANA });
      expect(sala.getSnapshot()).toMatchObject({ fase: 'aberta', passagem: { fase: 'enviando' } });
      socket.onclose?.({ code: FECHAMENTO.substituida });
      const passado = { codigo: 'ABCDE', novoHost: 'Ana', nome: 'Caio' };
      expect(sala.getSnapshot()).toEqual({ fase: 'fechada', sessionId: 1, passado });
    });

    it('reconhece a passagem mesmo se a rede caiu enquanto o outro assumia', async () => {
      const { sala, socket, de, receber } = await abrir();
      sala.convidarParaHost(ANA);
      de(ANA, { acao: 'host', resposta: 'aceitar' });
      receber({ t: 'convite-host', chave: PROVISORIA });
      socket.onclose?.({ code: 1006 });
      jest.advanceTimersByTime(1000);
      Socket.made.at(-1)!.onclose?.({ code: FECHAMENTO.chaveInvalida });
      expect(sala.getSnapshot()).toMatchObject({ fase: 'fechada', passado: { novoHost: 'Ana' } });
    });

    it('continua host se o convidado recusa, cai, falha ou não responde', async () => {
      const { sala, de, receber, paraAna, enviadas } = await abrir();
      const cancelados = () => enviadas().filter((m) => m.t === 'cancelar-convite').length;
      const aviso = (avisoPassagem: string) => {
        expect(sala.getSnapshot()).toMatchObject({ fase: 'aberta', avisoPassagem });
        expect(sala.getSnapshot()).not.toHaveProperty('passagem.fase');
        expect(paraAna().at(-1)).toMatchObject({ tela: 'espera' });
      };
      const aceitar = () => {
        sala.convidarParaHost(ANA);
        de(ANA, { acao: 'host', resposta: 'aceitar' });
        receber({ t: 'convite-host', chave: PROVISORIA });
      };
      sala.convidarParaHost(ANA);
      de(ANA, { acao: 'host', resposta: 'recusar' });
      aviso('recusou');
      expect(cancelados()).toBe(0);
      aceitar();
      de(ANA, { acao: 'host', resposta: 'falhou' });
      aviso('falhou');
      aceitar();
      jest.advanceTimersByTime(45_000);
      aviso('falhou');
      aceitar();
      receber({ t: 'entrou', aparelho: ANA });
      aviso('falhou');
      // A chave provisória deixa de valer a cada tentativa que falha.
      expect(cancelados()).toBe(3);
      const partes = () => paraAna().filter((dados) => dados.parteSessao).length;
      const antes = partes();
      receber({ t: 'convite-host', chave: PROVISORIA });
      expect(partes()).toBe(antes);
      sala.convidarParaHost(ANA);
      receber({ t: 'saiu', aparelho: ANA });
      expect(sala.getSnapshot()).toMatchObject({ avisoPassagem: 'caiu' });
    });

    it('não passa com partida em andamento, nem se ela começou depois do convite', async () => {
      const { sala, de, paraAna } = await abrir();
      jest.mocked(hasRunningGame).mockReturnValueOnce(true);
      sala.convidarParaHost(ANA);
      expect(sala.getSnapshot()).toMatchObject({ avisoPassagem: 'partida' });
      sala.convidarParaHost(ANA);
      jest.mocked(hasRunningGame).mockReturnValueOnce(true);
      de(ANA, { acao: 'host', resposta: 'aceitar' });
      expect(sala.getSnapshot()).toMatchObject({ avisoPassagem: 'partida' });
      expect(paraAna().some((dados) => dados.parteSessao)).toBe(false);
    });

    it('o novo host troca a chave ao entrar e a repete até a sala confirmar', () => {
      const sala = new SalaHost();
      const chaves = { chaveAnterior: 'a'.repeat(32), chave: 'c'.repeat(32) };
      sala.assumir(
        db,
        { sessionId: 9, hostId: 2, codigo: 'ABCDE', ...chaves, ligacoes: { [BIA]: 3 } },
        jogadores,
      );
      const enviadas = () => JSON.parse(Socket.made.at(-1)!.send.mock.calls[0][0]);
      const abrirSocket = () => {
        Socket.made.at(-1)!.readyState = Socket.OPEN;
        Socket.made.at(-1)!.onopen?.();
      };
      abrirSocket();
      expect(enviadas()).toMatchObject({ chave: 'a'.repeat(32), nova: 'c'.repeat(32) });
      Socket.made.at(-1)!.onclose?.({ code: 1006 });
      jest.advanceTimersByTime(1000);
      abrirSocket();
      expect(enviadas()).toMatchObject({ chave: 'a'.repeat(32), nova: 'c'.repeat(32) });
      Socket.made.at(-1)!.confirm();
      expect(sala.getSnapshot()).toMatchObject({
        conexao: 'conectada',
        hostId: 2,
        lobby: { ligacoes: { [BIA]: 3 } },
      });
      const guardado = JSON.parse(
        jest.mocked(registroHost.setItemSync).mock.calls.at(-1)![1] as string,
      );
      expect(guardado).toMatchObject({ chave: 'c'.repeat(32), sessionId: 9 });
      expect(guardado).not.toHaveProperty('chaveAnterior');
    });
  });
});
