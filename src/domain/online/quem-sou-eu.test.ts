import {
  createQse,
  markQseGuessed,
  passQseTurn,
  startQseTurns,
  writeCharacter,
  type QseState,
} from '../quem-sou-eu';
import { lerTelaConvidado } from './lobby';
import {
  escondidosNaEspera,
  escondidosNoHost,
  lerMensagemPassarQse,
  lerMensagemQse,
  listaNoHost,
  mensagemPassarQse,
  mensagemQse,
  podeEscrever,
  podePassar,
  telaQse,
  timerDaVez,
  todosNoProprioAparelho,
} from './quem-sou-eu';

const ANA = 1;
const BIA = 2;
const CAIO = 3;
const players = [
  { id: ANA, name: 'Ana' },
  { id: BIA, name: 'Bia' },
  { id: CAIO, name: 'Caio' },
];
const novo = (): QseState =>
  createQse({
    players,
    source: 'dicionario',
    turnSeconds: null,
    characters: ['Batman', 'Shrek', 'Saci'],
  });

describe('telas do Quem sou eu? no aparelho (QSE-07.1)', () => {
  it('QSE-01.7: surpresa permite escrever sem receber o alvo ou os personagens escolhidos', () => {
    const state = createQse({
      players,
      source: 'jogadores',
      turnSeconds: null,
      recipient: 'hidden',
      showWritten: true,
    });
    const escrita = writeCharacter(state, 'Shrek', CAIO);
    const tela = telaQse(escrita, BIA);
    expect(tela?.fase).toEqual({
      tipo: 'escrever',
      passo: 1,
      alvo: { id: 0, name: 'essa pessoa' },
      surpresa: true,
      faltam: players.slice(0, 2),
    });
    expect(lerTelaConvidado(JSON.parse(JSON.stringify(tela)))).toEqual(tela);
    expect(podeEscrever(escrita, BIA, 1)).toBe(true);
    const enviado = telaQse(writeCharacter(escrita, 'Saci', BIA), BIA);
    expect(enviado?.fase).toEqual({
      tipo: 'escrever',
      passo: 1,
      alvo: null,
      faltam: [players[0]],
    });
  });

  it('nunca envia ao jogador o próprio personagem antes de ele acertar', () => {
    const jogo = startQseTurns(novo());
    for (const state of [novo(), jogo, passQseTurn(jogo)]) {
      for (const { id } of players) {
        const texto = JSON.stringify(telaQse(state, id));
        for (const outro of players) {
          expect(texto.includes(state.characters[outro.id])).toBe(outro.id !== id);
        }
      }
    }
  });

  it('mostra a vez, a cor e quem já acertou', () => {
    const state = markQseGuessed(startQseTurns(novo()));
    expect(telaQse(state, BIA, { [ANA]: 4 })).toEqual({
      tela: 'quem-sou-eu',
      nome: 'Bia',
      fase: {
        tipo: 'jogo',
        vez: { id: BIA, name: 'Bia' },
        minhaVez: true,
        proximo: { id: CAIO, name: 'Caio' },
        naRoda: [
          { jogador: { id: BIA, name: 'Bia' }, personagem: null },
          { jogador: { id: CAIO, name: 'Caio' }, personagem: 'Saci' },
        ],
        acertaram: [
          {
            posicao: 1,
            jogador: { id: ANA, name: 'Ana', cor: 4 },
            personagem: 'Batman',
            perdeu: false,
            rodada: 1,
            segundos: 0,
          },
        ],
        rodada: 1,
        ultimaRodada: false,
        jogada: 2,
      },
    });
  });

  it('o próximo é opcional: falta na distribuição e com o host num app mais antigo', () => {
    expect(telaQse(novo(), BIA)?.fase).not.toHaveProperty('proximo');
    const antiga = JSON.parse(JSON.stringify(telaQse(startQseTurns(novo()), BIA)));
    delete antiga.fase.proximo;
    expect(lerTelaConvidado(antiga)).toEqual(antiga);
    antiga.fase.proximo = { id: 'x' };
    expect(lerTelaConvidado(antiga)).toBeNull();
  });

  it('no fim, todos veem a colocação; quem não está no jogo não tem tela', () => {
    const fim = markQseGuessed(markQseGuessed(startQseTurns(novo())));
    expect(telaQse(fim, CAIO)?.fase).toMatchObject({
      tipo: 'fim',
      colocacao: [{ perdeu: false }, { perdeu: false }, { personagem: 'Saci', perdeu: true }],
    });
    expect(telaQse(fim, 99)).toBeNull();
  });

  it('o convidado lê as telas de todas as fases e recusa as fora do formato', () => {
    const escrita = createQse({ players, source: 'jogadores', turnSeconds: null });
    const jogo = startQseTurns(novo());
    const fim = markQseGuessed(markQseGuessed(jogo));
    const podio = { ...jogo, phase: 'fim' as const, finish: 'podio' as const };
    for (const state of [escrita, novo(), jogo, markQseGuessed(jogo), fim, podio]) {
      for (const { id } of players) {
        const tela = telaQse(state, id, { [ANA]: 0 });
        expect(lerTelaConvidado(JSON.parse(JSON.stringify(tela)))).toEqual(tela);
      }
    }
    const tela = { tela: 'quem-sou-eu', nome: 'Bia' };
    for (const fase of [
      null,
      { tipo: 'outra' },
      { tipo: 'fim', colocacao: [{}] },
      { tipo: 'escrever', passo: 0, faltam: [{ id: 1, name: 'Ana' }] },
      { tipo: 'escrever', passo: 0, alvo: null },
      { tipo: 'jogo', vez: null, minhaVez: false, naRoda: [{ personagem: 'x' }], acertaram: [] },
    ]) {
      expect(lerTelaConvidado({ ...tela, fase })).toBeNull();
    }
  });
});

describe('passar a vez no próprio aparelho (QSE-07.11)', () => {
  it('só quem está na vez recebe a jogada e pode passá-la, uma vez', () => {
    const jogo = startQseTurns(novo());
    const { moves } = jogo;
    expect(telaQse(jogo, ANA)?.fase).toMatchObject({ jogada: moves });
    expect(telaQse(jogo, BIA)?.fase).not.toHaveProperty('jogada');
    expect(podePassar(jogo, ANA, moves)).toBe(true);
    expect(podePassar(jogo, BIA, moves)).toBe(false);
    expect(podePassar(passQseTurn(jogo), ANA, moves)).toBe(false);
    expect(podePassar(passQseTurn(jogo), BIA, moves)).toBe(false);
    expect(podePassar(novo(), ANA, 0)).toBe(false);
  });

  it('confere a mensagem e ignora a jogada de quem não está na vez', () => {
    expect(lerMensagemPassarQse(mensagemPassarQse(3))).toEqual(mensagemPassarQse(3));
    for (const ruim of [null, mensagemPassarQse(-1), { acao: 'quem-sou-eu', jogada: 1 }]) {
      expect(lerMensagemPassarQse(ruim)).toBeNull();
    }
    const deBia = telaQse(startQseTurns(novo()), BIA)!;
    expect(lerTelaConvidado({ ...deBia, fase: { ...deBia.fase, jogada: 1 } })).toEqual(deBia);
  });
});

describe('celular do host (QSE-07.2, QSE-07.4)', () => {
  it('esconde sempre o do host, e o da vez só de quem está sem aparelho', () => {
    const vezDaBia = passQseTurn(startQseTurns(novo()));
    expect(escondidosNoHost(vezDaBia, ANA, [BIA])).toEqual([ANA]);
    expect(escondidosNoHost(vezDaBia, ANA, [CAIO])).toEqual([ANA, BIA]);
    expect(escondidosNoHost(startQseTurns(novo()), ANA, [])).toEqual([ANA]);
  });

  it('tem a lista do convidado, sem o do host e o de quem joga por este celular (QSE-07.8)', () => {
    const vezDaBia = markQseGuessed(startQseTurns(novo()));
    const personagens = (conectados: number[]) =>
      listaNoHost(vezDaBia, CAIO, conectados).naRoda.map((r) => r.personagem);
    expect(personagens([BIA])).toEqual(['Shrek', null]);
    expect(personagens([])).toEqual([null, null]);
    const noConvidado = telaQse(vezDaBia, CAIO, { [ANA]: 4 })?.fase;
    expect(noConvidado).toMatchObject(listaNoHost(vezDaBia, CAIO, [BIA], { [ANA]: 4 }));
  });

  it('sabe quando todos acompanham no próprio aparelho', () => {
    expect(todosNoProprioAparelho(novo(), ANA, [BIA, CAIO])).toBe(true);
    expect(todosNoProprioAparelho(novo(), ANA, [BIA])).toBe(false);
  });
});

describe('escrever no próprio aparelho (QSE-07.3)', () => {
  it('todos escrevem ao mesmo tempo, uma vez cada um, sem ver o que os outros escreveram', () => {
    const state = createQse({ players, source: 'jogadores', turnSeconds: null });
    expect(telaQse(state, ANA)?.fase).toMatchObject({ passo: 0, alvo: { name: 'Bia' } });
    expect(telaQse(state, CAIO)?.fase).toMatchObject({ passo: 2, alvo: { name: 'Ana' } });
    expect(podeEscrever(state, ANA, 0)).toBe(true);
    expect(podeEscrever(state, BIA, 0)).toBe(false);
    expect(podeEscrever(state, CAIO, 2)).toBe(true);
    const depois = writeCharacter(state, 'Batman', CAIO);
    expect(podeEscrever(depois, CAIO, 2)).toBe(false);
    expect(telaQse(depois, CAIO)?.fase).toEqual({
      tipo: 'escrever',
      passo: 2,
      alvo: null,
      faltam: [
        { id: ANA, name: 'Ana' },
        { id: BIA, name: 'Bia' },
      ],
    });
    for (const { id } of players) {
      expect(JSON.stringify(telaQse(depois, id))).not.toContain('Batman');
    }
    expect(podeEscrever(novo(), ANA, 0)).toBe(false);
  });

  it('com a opção ligada, mostra os já escolhidos, mas nunca o do dono (QSE-02.3)', () => {
    let state = createQse({ players, source: 'jogadores', turnSeconds: null, showWritten: true });
    state = writeCharacter(writeCharacter(state, 'Batman', CAIO), 'Shrek', ANA);
    const tela = telaQse(state, BIA, { [ANA]: 4 });
    expect(tela?.fase).toMatchObject({
      alvo: { name: 'Caio' },
      escolhidos: [
        { jogador: { id: ANA, name: 'Ana', cor: 4 }, personagem: 'Batman' },
        { jogador: { id: BIA, name: 'Bia' }, personagem: null },
      ],
    });
    for (const { id } of players) {
      const enviada = telaQse(state, id);
      const texto = JSON.stringify(enviada);
      expect(texto.includes('Batman')).toBe(id !== ANA);
      expect(texto.includes('Shrek')).toBe(id !== BIA);
      expect(lerTelaConvidado(JSON.parse(texto))).toEqual(enviada);
    }
  });

  it('manda o timer da vez, parado ou correndo, a todos os aparelhos (QSE-07.10)', () => {
    const jogo = startQseTurns({ ...novo(), turnSeconds: 60 });
    expect(timerDaVez(jogo, null, 0)).toEqual({ restanteMs: 60_000, rodando: false });
    expect(timerDaVez(jogo, { leftMs: 5_000 }, 0)).toEqual({ restanteMs: 5_000, rodando: false });
    expect(timerDaVez(jogo, { endsAt: 9_000 }, 2_000)).toEqual({
      restanteMs: 7_000,
      rodando: true,
    });
    expect(timerDaVez(jogo, { endsAt: 9_000 }, 10_000)?.restanteMs).toBe(0);
    // Sem timer ou antes da primeira vez, não há o que mostrar.
    expect(timerDaVez({ ...jogo, turnSeconds: null }, null, 0)).toBeNull();
    expect(timerDaVez({ ...novo(), turnSeconds: 60 }, null, 0)).toBeNull();

    const timer = { restanteMs: 7_000, rodando: true };
    for (const { id } of players) {
      const tela = telaQse(jogo, id, {}, timer);
      expect(tela?.fase).toMatchObject({ timer });
      expect(lerTelaConvidado(JSON.parse(JSON.stringify(tela)))).toEqual(tela);
    }
    // Host com app anterior ou timer fora do formato: a tela continua valendo, sem o timer.
    const semTimer = telaQse(jogo, BIA)!;
    expect(semTimer.fase).not.toHaveProperty('timer');
    const ruim = { ...semTimer, fase: { ...semTimer.fase, timer: { restanteMs: -1 } } };
    expect(lerTelaConvidado(ruim)).toEqual(semTimer);
  });

  it('na espera, o host esconde o dele e o de quem não tem aparelho', () => {
    const state = createQse({ players, source: 'jogadores', turnSeconds: null });
    expect(escondidosNaEspera(state, ANA, [BIA, CAIO], null)).toEqual([ANA]);
    expect(escondidosNaEspera(state, ANA, [ANA, BIA], null)).toEqual([ANA, CAIO]);
    // Caio entrou na sala enquanto escrevia no celular do host.
    expect(escondidosNaEspera(state, ANA, [BIA, CAIO], CAIO)).toEqual([ANA, CAIO]);
  });

  it('lê a escrita de um host com app anterior, um por vez', () => {
    const quem = { id: ANA, name: 'Ana' };
    const fase = { tipo: 'escrever', passo: 0, quem, alvo: null };
    expect(lerTelaConvidado({ tela: 'quem-sou-eu', nome: 'Bia', fase })).toMatchObject({
      fase: { alvo: null, faltam: [quem] },
    });
  });

  it('confere a mensagem do convidado', () => {
    expect(lerMensagemQse(mensagemQse(1, '  Saci   Pererê '))).toEqual(
      mensagemQse(1, 'Saci Pererê'),
    );
    for (const ruim of [
      null,
      'x',
      mensagemQse(1, '  '),
      mensagemQse(-1, 'a'),
      { acao: 'quem-sou-eu', passo: 0, texto: 3 },
      { acao: 'outra', passo: 0, texto: 'a' },
    ]) {
      expect(lerMensagemQse(ruim)).toBeNull();
    }
  });
});
