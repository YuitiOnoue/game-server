/** @jest-environment node */
import { FECHAMENTO, PING, PONG } from '../domain/online/protocolo';
import type { TelaConvidado } from '../domain/online/lobby';
import { mostLikelyMessage } from '../domain/online/quem-e-mais-provavel';
import { SalaConvidado } from './sala-convidado';

class Socket {
  static OPEN = 1;
  static created: Socket[] = [];
  readyState = 0;
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: (event: { code: number }) => void;
  send = jest.fn();
  close = jest.fn();

  constructor() {
    Socket.created.push(this);
  }

  open() {
    this.readyState = Socket.OPEN;
    this.onopen?.();
  }

  confirm() {
    this.onmessage?.({
      data: JSON.stringify({ t: 'pronto-convidado', aparelho: 'a'.repeat(12), host: true }),
    });
  }
}

describe('reconexão do convidado (RF-14.9)', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket')!;
  beforeEach(() => {
    jest.useFakeTimers();
    Socket.created = [];
    Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: Socket });
  });
  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(globalThis, 'WebSocket', original);
  });

  it('retoma imediatamente sem duplicar conexão e ignora eventos atrasados', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    const previous = Socket.created[0];
    previous.onclose?.({ code: 1006 });
    guest.reconectarAgora();
    guest.reconectarAgora();
    jest.advanceTimersByTime(1000);
    expect(Socket.created).toHaveLength(2);
    previous.open();
    previous.confirm();
    previous.onclose?.({ code: FECHAMENTO.encerrada });
    expect(previous.send).not.toHaveBeenCalled();
    expect(guest.getSnapshot().fase).toBe('sem-conexao');

    const current = Socket.created[1];
    current.open();
    current.confirm();
    jest.advanceTimersByTime(25000);
    expect(current.send.mock.calls.filter(([s]) => s === PING)).toHaveLength(1);

    guest.parar();
    jest.advanceTimersByTime(50000);
    expect(current.close).toHaveBeenCalledTimes(1);
    expect(Socket.created).toHaveLength(2);
    expect(current.send.mock.calls.filter(([s]) => s === PING)).toHaveLength(1);
  });

  it('ao voltar, mantém a conexão que responde e troca a que não responde', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    const alive = Socket.created[0];
    alive.open();
    alive.confirm();
    guest.reconectarAgora();
    guest.reconectarAgora();
    expect(alive.send.mock.calls.filter(([s]) => s === PING)).toHaveLength(1);
    alive.onmessage?.({ data: PONG });
    jest.advanceTimersByTime(3000);
    expect(Socket.created).toHaveLength(1);

    guest.reconectarAgora();
    jest.advanceTimersByTime(3000);
    expect(alive.close).toHaveBeenCalledTimes(1);
    expect(Socket.created).toHaveLength(2);
    // O fechamento atrasado da conexão trocada não derruba a nova.
    alive.onclose?.({ code: FECHAMENTO.substituida });
    expect(guest.getSnapshot().fase).toBe('sem-conexao');
    guest.parar();
  });

  it('ao voltar, dá mais tempo para uma conexão que ainda está abrindo', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    guest.reconectarAgora();
    jest.advanceTimersByTime(9999);
    expect(Socket.created).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(Socket.created).toHaveLength(2);
    guest.parar();
  });

  describe('jogada guardada', () => {
    const voto = { acao: 'impostor-voto', jogador: 3 };
    const votar = (momento: string) => ({
      tela: 'impostor-votar',
      nome: 'Bia',
      opcoes: [{ id: 3, name: 'Caio' }],
      momento,
    });
    const receber = (socket: Socket, mensagem: object) =>
      socket.onmessage?.({ data: JSON.stringify(mensagem) });
    const tela = (socket: Socket, dados: object) => receber(socket, { t: 'dados', dados });
    const votos = (socket: Socket) =>
      socket.send.mock.calls.filter(([texto]) => texto.includes('impostor-voto')).length;

    function votando() {
      const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
      guest.iniciar();
      const socket = Socket.created[0];
      socket.open();
      socket.confirm();
      tela(socket, votar('1:1'));
      return { guest, socket };
    }

    it('espera o host voltar, vai uma vez e para quando a tela muda', () => {
      const { guest, socket } = votando();
      receber(socket, { t: 'host', conectado: false });
      expect(guest.getSnapshot()).toMatchObject({ fase: 'aguardando-host', guardada: false });
      guest.jogar(voto);
      expect(guest.getSnapshot()).toMatchObject({ fase: 'aguardando-host', guardada: true });
      socket.send.mockClear();

      receber(socket, { t: 'host', conectado: true });
      // O host que recarregou manda a espera antes de abrir a partida salva.
      tela(socket, { tela: 'espera', nome: 'Bia' });
      expect(votos(socket)).toBe(0);
      tela(socket, votar('1:1'));
      expect(votos(socket)).toBe(1);
      tela(socket, { tela: 'impostor-votou', nome: 'Bia' });
      tela(socket, votar('1:2'));
      expect(votos(socket)).toBe(1);
      expect(guest.getSnapshot()).toMatchObject({ fase: 'tela', guardada: false });
      guest.parar();
    });

    it('não manda a jogada de uma rodada que já passou', () => {
      const { guest, socket } = votando();
      receber(socket, { t: 'host', conectado: false });
      guest.jogar(voto);
      socket.send.mockClear();
      tela(socket, votar('1:2'));
      tela(socket, votar('1:1'));
      expect(votos(socket)).toBe(0);
      guest.parar();
    });

    it('envia a pergunta pelo caminho direto e preserva o voto guardado (QMP-02)', () => {
      const { guest, socket } = votando();
      receber(socket, { t: 'host', conectado: false });
      guest.jogar(voto);
      socket.send.mockClear();

      const pergunta = mostLikelyMessage('partida', {
        kind: 'write',
        text: 'perder o voo',
        requestId: 1,
      });
      guest.jogar(pergunta);
      const envio = JSON.stringify({ t: 'enviar', dados: pergunta });
      expect(socket.send).toHaveBeenCalledWith(envio);
      socket.send.mockClear();

      receber(socket, { t: 'host', conectado: true });
      tela(socket, votar('1:1'));
      expect(votos(socket)).toBe(1);
      expect(socket.send).not.toHaveBeenCalledWith(envio);
      guest.parar();
    });

    it('avisa se o host parece conectado mas não responde, e reenvia na conexão nova', () => {
      const { guest, socket } = votando();
      guest.jogar(voto);
      expect(votos(socket)).toBe(1);
      jest.advanceTimersByTime(2999);
      expect(guest.getSnapshot()).toMatchObject({ fase: 'tela', guardada: false });
      jest.advanceTimersByTime(1);
      expect(guest.getSnapshot()).toMatchObject({ fase: 'tela', guardada: true });

      socket.onclose?.({ code: 1006 });
      expect(guest.getSnapshot()).toMatchObject({ fase: 'sem-conexao', guardada: true });
      jest.advanceTimersByTime(1000);
      const next = Socket.created[1];
      next.open();
      next.confirm();
      tela(next, votar('1:1'));
      expect(votos(next)).toBe(1);
      expect(next.send.mock.calls.at(-1)[0]).toContain('esperaMs');
      guest.parar();
    });

    it('sem a partida na tela (host com app anterior), só envia', () => {
      const { guest, socket } = votando();
      tela(socket, { ...votar(''), momento: undefined });
      guest.jogar(voto);
      jest.advanceTimersByTime(5000);
      expect(votos(socket)).toBe(1);
      expect(guest.getSnapshot()).toMatchObject({ fase: 'tela', guardada: false });
      guest.parar();
    });
  });

  it('guarda o papel confirmado para rever, até o jogador sair do aparelho (IMP-10.9)', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    const socket = Socket.created[0];
    socket.open();
    socket.confirm();
    const tela = (dados: object) =>
      socket.onmessage?.({ data: JSON.stringify({ t: 'dados', dados }) });
    const revelar = (momento: string, palavra: string) => ({
      tela: 'impostor-revelar',
      nome: 'Bia',
      papel: 'inocente',
      palavra,
      dica: null,
      momento,
    });
    const rodada = { tela: 'impostor-rodada', momento: '1:2' } as TelaConvidado;
    const palavra = () => guest.papelParaRever(rodada)?.palavra;

    tela(revelar('1:1', 'Praia'));
    expect(palavra()).toBeUndefined();
    guest.jogar({ acao: 'impostor-vi', momento: '1:1' });
    // O host repete a tela antes de receber a confirmação: o papel continua guardado.
    tela(revelar('1:1', 'Praia'));
    tela({ tela: 'espera', nome: 'Bia' });
    expect(palavra()).toBe('Praia');
    tela({ tela: 'nome', jogadores: [] });
    expect(palavra()).toBeUndefined();
    guest.parar();
  });

  it('avisa quando o host manda uma tela que a página não conhece (RF-14.18)', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    const socket = Socket.created[0];
    const receber = (m: unknown) => socket.onmessage?.({ data: JSON.stringify(m) });
    socket.open();
    socket.confirm();
    receber({ t: 'dados', dados: { tela: 'espera', nome: 'Bia' } });
    receber({ t: 'dados', dados: { outro: 1 } });
    expect(guest.getSnapshot().fase).toBe('tela');
    receber({ t: 'dados', dados: { tela: 'jogo-do-futuro', nome: 'Bia' } });
    expect(guest.getSnapshot()).toEqual({ fase: 'desatualizado' });

    // A espera de antes não volta com o host: ele manda a tela de novo.
    receber({ t: 'host', conectado: false });
    expect(guest.getSnapshot()).toMatchObject({ fase: 'aguardando-host', tela: null });
    receber({ t: 'host', conectado: true });
    expect(guest.getSnapshot().fase).toBe('conectando');
    receber({ t: 'dados', dados: { tela: 'espera', nome: 'Bia' } });
    expect(guest.getSnapshot().fase).toBe('tela');
    guest.parar();
  });

  it('encerra definitivamente com o motivo da sala', () => {
    const guest = new SalaConvidado('ABCDE', 'a'.repeat(32));
    guest.iniciar();
    Socket.created[0].onclose?.({ code: FECHAMENTO.encerrada });
    guest.reconectarAgora();
    jest.advanceTimersByTime(20000);
    expect(Socket.created).toHaveLength(1);
    expect(guest.getSnapshot()).toEqual({ fase: 'fim', motivo: 'encerrada' });
  });
});
