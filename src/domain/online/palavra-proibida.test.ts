import { applyAction, createMatch, type MatchState } from '../match';
import {
  beginForbiddenTurn,
  confirmForbiddenTurn,
  DEFAULT_FORBIDDEN_CONFIG,
  DEFAULT_MIME_CONFIG,
  endForbiddenTurn,
  forbiddenMatchConfig,
  markForbiddenWord,
  type ForbiddenConfig,
} from '../palavra-proibida';
import { aoReceberTela, momentoDaTela, podeJogarSemHost } from './jogada';
import { lerTelaConvidado, type TelaConvidado } from './lobby';
import {
  lerMensagemProibida,
  lerPalavrasProibidas,
  mensagemPalavras,
  mensagemProibida,
  podeJogarProibida,
  telaProibida,
  telaProibidaHost,
  type JogadaProibida,
} from './palavra-proibida';
import { bytesUtf8, MAX_BYTES_CONVIDADO, MAX_BYTES_HOST } from './protocolo';

const [ANA, BIA, CAIO, DUDA, EVA] = [1, 2, 3, 4, 5];
const nomes = { [ANA]: 'Ana', [BIA]: 'Bia', [CAIO]: 'Caio', [DUDA]: 'Duda', [EVA]: 'Eva' };
const palavra = (text: string) => ({ text, forbidden: ['praia', 'areia'] });

function nova(rounds = 1, base: ForbiddenConfig = DEFAULT_FORBIDDEN_CONFIG): MatchState {
  const config = { ...base, rounds };
  const criada = createMatch({
    config: forbiddenMatchConfig(config),
    players: [ANA, BIA, CAIO, DUDA],
    teams: [
      [ANA, BIA],
      [CAIO, DUDA],
    ],
    proibida: { config, turn: null },
  });
  if (!criada.ok) throw new Error(criada.error);
  return criada.match;
}
/** Ana (Time 1) descreve "mar". */
const jogando = (rounds?: number, base?: ForbiddenConfig) =>
  beginForbiddenTurn(nova(rounds, base), palavra('mar'));
const SO_QUEM_DESCREVE = { ...DEFAULT_FORBIDDEN_CONFIG, hideFromOthers: true };
const tela = (state: MatchState, jogador: number, acabaEm: number | null = 5000) =>
  telaProibida(7, state, jogador, nomes, acabaEm, 1000);
/** O que chega ao aparelho depois de passar pela sala. */
const recebida = (t: TelaConvidado | null) => lerTelaConvidado(JSON.parse(JSON.stringify(t)));

describe('tela de cada um na Palavra proibida online (PRO-06)', () => {
  it('mostra a palavra a quem descreve e aos outros times, nunca aos colegas', () => {
    const state = jogando();
    for (const id of [ANA, CAIO, DUDA]) {
      expect(tela(state, id)?.fase).toMatchObject({ palavra: palavra('mar'), restanteMs: 4000 });
    }
    const colega = JSON.stringify(tela(state, BIA));
    expect(colega).not.toContain('mar');
    expect(colega).not.toContain('praia');
    expect(tela(state, BIA)).toMatchObject({ papel: 'adivinha', time: 0, quem: 'Ana (Time 1)' });
    expect(tela(state, EVA)).toBeNull();
  });

  it('esconde a palavra de todos na pausa e do host sem time', () => {
    const state = jogando();
    for (const id of [ANA, BIA, CAIO]) {
      expect(tela(state, id, null)?.fase).toMatchObject({ correndo: false, palavra: null });
    }
    const host = telaProibidaHost(7, state, EVA, nomes, 5000, 1000);
    expect(host).toMatchObject({ papel: 'adivinha', time: null, fase: { palavra: null } });
  });

  it('com a palavra só para quem descreve, os outros times nunca a recebem (PRO-06.2)', () => {
    const state = jogando(1, SO_QUEM_DESCREVE);
    expect(tela(state, ANA)?.fase).toMatchObject({ palavra: palavra('mar') });
    for (const id of [BIA, CAIO, DUDA]) {
      expect(JSON.stringify(tela(state, id))).not.toMatch(/mar|praia/);
    }
    const fiscal = tela(state, CAIO)!;
    expect(recebida(fiscal)).toEqual(fiscal);
    expect(momentoDaTela(fiscal)).toBeNull();
  });

  it('leva a cor do dono e a de quem descreve (RF-01.15) e o alerta (PRO-03.5)', () => {
    const cores = { [ANA]: 0, [CAIO]: 2 };
    const enviada = telaProibida(7, jogando(), CAIO, nomes, 5000, 1000, cores);
    expect(enviada).toMatchObject({
      cor: 2,
      corDeQuem: 0,
      alerta: { sound: false, vibrate: false },
    });
    expect(recebida(enviada)).toEqual(enviada);
    // Host com o app anterior: a palavra e o alerta continuam como eram.
    const { alerta: _alerta, outrosVeem: _outrosVeem, ...antiga } = enviada!;
    expect(lerTelaConvidado(antiga)).toMatchObject({
      outrosVeem: true,
      alerta: { sound: true, vibrate: true },
    });
  });

  it('chega inteira ao aparelho em cada fase', () => {
    const perde = { ...DEFAULT_FORBIDDEN_CONFIG, penalty: 1 };
    const conferindo = endForbiddenTurn(
      markForbiddenWord(jogando(1, perde), 'foul', palavra('sol'), 900),
    );
    const segunda = confirmForbiddenTurn(conferindo);
    const fim = confirmForbiddenTurn(endForbiddenTurn(beginForbiddenTurn(segunda, palavra('lua'))));
    const parada = applyAction(jogando(), { type: 'finish', stopped: true });
    for (const state of [nova(), jogando(), conferindo, segunda, fim, parada]) {
      for (const id of [ANA, BIA, CAIO]) {
        expect(recebida(tela(state, id))).toEqual(tela(state, id));
      }
    }
    expect(tela(conferindo, BIA)?.fase).toEqual({
      tipo: 'conferir',
      pontos: -1,
      semPalavras: false,
      palavras: [
        { texto: 'mar', resultado: 'foul' },
        { texto: 'sol', resultado: 'skipped' },
      ],
    });
    expect(tela(fim, BIA)).toMatchObject({
      placar: [
        { time: 1, pontos: 0, posicao: 1 },
        { time: 0, pontos: -1, posicao: 2 },
      ],
      fase: { tipo: 'fim', vencedores: [1], empate: false, interrompida: false },
    });
    expect(tela(parada, BIA)?.placar[0]).not.toHaveProperty('posicao');
  });

  it('cabe no limite da sala mesmo com muitas palavras puladas', () => {
    let state = jogando();
    for (let i = 0; i < 400; i++) {
      state = markForbiddenWord(state, 'skipped', palavra('ã'.repeat(40)), 1000);
    }
    const texto = JSON.stringify(tela(endForbiddenTurn(state), BIA));
    expect(bytesUtf8(texto)).toBeLessThan(MAX_BYTES_HOST - 200);
  });
});

describe('jogadas pelo aparelho (RF-14.13)', () => {
  const pode = (state: MatchState, jogador: number, jogada: JogadaProibida, vez?: number) =>
    podeJogarProibida(state, jogador, { vez: vez ?? state.turns.turnNumber, jogada });
  const marcar = (resultado: 'hit' | 'skipped' | 'foul', indice = 0): JogadaProibida => ({
    tipo: 'palavra',
    indice,
    resultado,
  });

  it('quem descreve conduz a vez, e só os outros times marcam a proibida', () => {
    const state = jogando();
    expect(pode(nova(), ANA, { tipo: 'comecar' })).toBe(true);
    expect(pode(nova(), CAIO, { tipo: 'comecar' })).toBe(false);
    expect(pode(state, ANA, { tipo: 'comecar' })).toBe(false);
    for (const jogada of [marcar('hit'), marcar('skipped'), { tipo: 'pausar' } as const]) {
      expect(pode(state, ANA, jogada)).toBe(true);
      expect(pode(state, BIA, jogada)).toBe(false);
      expect(pode(state, CAIO, jogada)).toBe(false);
    }
    expect(pode(state, CAIO, marcar('foul'))).toBe(true);
    expect(pode(state, ANA, marcar('foul'))).toBe(false);
    expect(pode(state, BIA, marcar('foul'))).toBe(false);
  });

  it('quem descreve marca a proibida se só ele vê a palavra (PRO-06.1)', () => {
    const state = jogando(1, SO_QUEM_DESCREVE);
    expect(pode(state, ANA, marcar('foul'))).toBe(true);
    for (const id of [BIA, CAIO]) expect(pode(state, id, marcar('foul'))).toBe(false);
  });

  it('descarta o toque numa palavra ou numa vez que já passou', () => {
    const state = markForbiddenWord(jogando(), 'hit', palavra('sol'), 1000);
    expect(pode(state, CAIO, marcar('foul'))).toBe(false);
    expect(pode(state, CAIO, marcar('foul', 1))).toBe(true);
    expect(pode(state, CAIO, marcar('foul', 1), state.turns.turnNumber + 1)).toBe(false);
    expect(pode(endForbiddenTurn(state), ANA, marcar('hit', 1))).toBe(false);
  });

  it('lê só mensagens no formato', () => {
    const t = tela(jogando(), ANA)!;
    for (const jogada of [marcar('hit', 3), { tipo: 'continuar' } as const]) {
      const mensagem = mensagemProibida(t, jogada);
      expect(lerMensagemProibida(JSON.parse(JSON.stringify(mensagem)))).toEqual(mensagem);
    }
    for (const jogada of [{ tipo: 'encerrar' }, { ...marcar('hit'), resultado: 'x' }, null]) {
      expect(
        lerMensagemProibida({ acao: 'palavra-proibida', partida: 1, vez: 1, jogada }),
      ).toBeNull();
    }
  });
});

describe('sem o host (RF-14.9)', () => {
  it('guarda o toque na palavra, que ainda vale se a vez voltar pausada', () => {
    const state = jogando();
    const antes = tela(state, ANA);
    const jogada = { momento: momentoDaTela(antes)!, dados: {}, em: 0 };
    expect(podeJogarSemHost(antes!)).toBe(true);
    const pausada = tela(state, ANA, null)!;
    expect(podeJogarSemHost(pausada)).toBe(false);
    expect(aoReceberTela(jogada, pausada)).toBe('reenviar');
    const seguinte = tela(markForbiddenWord(state, 'foul', palavra('sol'), 1), ANA)!;
    expect(aoReceberTela(jogada, seguinte)).toBe('largar');
    expect(momentoDaTela(tela(state, BIA))).toBeNull();
    expect(momentoDaTela(tela(nova(), ANA))).toBeNull();
  });
});

describe('palavras escritas no aparelho (PRO-06.7)', () => {
  it('limpa as palavras e recusa o que não é do formato', () => {
    const lidas = lerPalavrasProibidas(
      mensagemPalavras([{ text: ' Mar ', forbidden: ['mar', 'praia', 'Praia'] }]),
    );
    expect(lidas).toEqual([{ text: 'Mar', forbidden: ['praia'] }]);
    expect(lerPalavrasProibidas(mensagemPalavras([]))).toBeNull();
    expect(lerPalavrasProibidas(mensagemPalavras(Array(11).fill(palavra('x'))))).toBeNull();
    expect(lerPalavrasProibidas({ acao: 'palavra-proibida-escrever', palavras: ['x'] })).toBeNull();
  });

  it('a maior rodada cabe numa mensagem do convidado', () => {
    const longa = 'ã'.repeat(40);
    const palavras = Array(10).fill({ text: longa, forbidden: Array(5).fill(longa) });
    const mensagem = {
      t: 'enviar',
      dados: { ...mensagemPalavras(palavras), momento: 'palavras:1' },
    };
    expect(bytesUtf8(JSON.stringify(mensagem))).toBeLessThan(MAX_BYTES_CONVIDADO);
  });

  it('uma recusa é um pedido novo, e as palavras enviadas não pedem mais nada', () => {
    const escrever = {
      tela: 'palavra-proibida-escrever' as const,
      nome: 'Bia',
      momento: 'palavras:1',
      quantas: 2,
      enviadas: false,
      tentativa: 0,
      erro: null,
    };
    expect(recebida(escrever)).toEqual(escrever);
    expect(momentoDaTela({ ...escrever, tentativa: 1 })).not.toBe(momentoDaTela(escrever));
    expect(momentoDaTela({ ...escrever, enviadas: true })).toBeNull();
    expect(lerTelaConvidado({ ...escrever, quantas: 0 })).toBeNull();
  });
});

describe('Mímica online (MIM-02)', () => {
  const nadar = { text: 'Nadar', forbidden: [] };
  const config = { ...DEFAULT_MIME_CONFIG, mime: { oneWord: true, target: 5 } };
  const state = beginForbiddenTurn(nova(1, config), nadar);

  it('manda a palavra a quem faz a mímica e aos outros times, nunca aos colegas', () => {
    for (const id of [ANA, CAIO]) {
      const enviada = tela(state, id);
      expect(enviada).toMatchObject({ mimica: { alvo: 5 }, fase: { palavra: nadar } });
      expect(recebida(enviada)).toEqual(enviada);
    }
    expect(JSON.stringify(tela(state, BIA))).not.toContain('Nadar');
  });

  it('ninguém marca palavra proibida, e só quem faz a mímica acerta ou pula (MIM-02.4)', () => {
    const marca = (jogador: number, resultado: 'hit' | 'skipped' | 'foul') =>
      podeJogarProibida(state, jogador, {
        vez: state.turns.turnNumber,
        jogada: { tipo: 'palavra', indice: 0, resultado },
      });
    expect(marca(ANA, 'hit')).toBe(true);
    expect(marca(ANA, 'skipped')).toBe(true);
    for (const id of [ANA, BIA, CAIO]) expect(marca(id, 'foul')).toBe(false);
    for (const id of [BIA, CAIO]) expect(marca(id, 'hit')).toBe(false);
  });

  it('a conferência diz que a vez parou no acerto (MIM-01.4)', () => {
    const conferindo = tela(markForbiddenWord(state, 'hit', null, 3000), BIA, null);
    expect(conferindo?.fase).toMatchObject({ tipo: 'conferir', pontos: 1, acertou: true });
    expect(recebida(conferindo)).toEqual(conferindo);
  });

  it('a tela de escrever diz que as palavras não têm proibidas (MIM-01.3)', () => {
    const escrever: TelaConvidado = {
      tela: 'palavra-proibida-escrever',
      nome: 'Ana',
      quantas: 3,
      mimica: true,
      enviadas: false,
      tentativa: 0,
      erro: null,
    };
    expect(recebida(escrever)).toEqual(escrever);
  });
});

describe('Palavra proibida sem times (PRO-07)', () => {
  function novaSolo(config: Partial<ForbiddenConfig> = {}, players = [ANA, BIA, CAIO]): MatchState {
    const completa = { ...DEFAULT_FORBIDDEN_CONFIG, rounds: 1, solo: true, ...config };
    const criada = createMatch({
      config: forbiddenMatchConfig(completa, true),
      players,
      teams: [],
      proibida: { config: completa, turn: null },
    });
    if (!criada.ok) throw new Error(criada.error);
    return criada.match;
  }
  const state = beginForbiddenTurn(novaSolo(), palavra('mar'));

  it('na Mímica, só quem está na vez recebe a palavra e diz quem acertou (MIM-06.2)', () => {
    const mime = { oneWord: false, target: null };
    const mimica = beginForbiddenTurn(novaSolo({ mime }), palavra('mar'));
    expect(tela(mimica, ANA)).toMatchObject({
      papel: 'descreve',
      mimica: { alvo: null },
      semTimes: { adivinhas: [{ id: BIA }, { id: CAIO }] },
      fase: { palavra: palavra('mar') },
    });
    for (const id of [BIA, CAIO]) {
      expect(tela(mimica, id)).toMatchObject({ papel: 'adivinha', fase: { palavra: null } });
    }
    const acertou = (quem?: number) =>
      podeJogarProibida(mimica, ANA, {
        vez: 0,
        jogada: { tipo: 'palavra', indice: 0, resultado: 'hit', ...(quem && { quem }) },
      });
    expect(acertou(BIA)).toBe(true);
    expect(acertou(ANA)).toBe(false);
    expect(acertou()).toBe(false);
  });

  it('só quem descreve recebe a palavra e os nomes de quem pode acertar', () => {
    const cores = { [BIA]: 1 };
    const descreve = telaProibida(7, state, ANA, nomes, 5000, 1000, cores)!;
    expect(descreve).toMatchObject({
      papel: 'descreve',
      time: null,
      quem: 'Ana',
      semTimes: {
        adivinhas: [
          { id: BIA, nome: 'Bia', cor: 1 },
          { id: CAIO, nome: 'Caio' },
        ],
      },
      placar: [{ jogador: 'Ana' }, { jogador: 'Bia', cor: 1 }, { jogador: 'Caio' }],
      fase: { palavra: palavra('mar') },
    });
    expect(recebida(descreve)).toEqual(descreve);
    for (const id of [BIA, CAIO]) {
      const outra = tela(state, id)!;
      expect(outra).toMatchObject({ papel: 'adivinha', semTimes: { adivinhas: [] } });
      expect(JSON.stringify(outra)).not.toMatch(/mar|praia/);
      expect(recebida(outra)).toEqual(outra);
    }
    expect(tela(state, DUDA)).toBeNull();
    expect(telaProibidaHost(7, state, BIA, nomes, 5000, 1000)?.fase).toMatchObject({
      palavra: null,
    });
  });

  it('a conferência e o fim chegam com os nomes', () => {
    const conferindo = endForbiddenTurn(markForbiddenWord(state, 'hit', palavra('sol'), 900, CAIO));
    expect(tela(conferindo, BIA)?.fase).toMatchObject({
      pontos: 1,
      palavras: [
        { texto: 'mar', resultado: 'hit', quem: 'Caio' },
        { texto: 'sol', resultado: 'skipped' },
      ],
    });
    const fim = applyAction(confirmForbiddenTurn(conferindo), { type: 'finish' });
    expect(tela(fim, BIA)).toMatchObject({
      placar: [
        { jogador: 'Ana', pontos: 1, posicao: 1 },
        { jogador: 'Caio', pontos: 1, posicao: 1 },
        { jogador: 'Bia', pontos: 0, posicao: 3 },
      ],
      fase: { tipo: 'fim', vencedores: ['Ana', 'Caio'], empate: true },
    });
    for (const t of [tela(conferindo, BIA), tela(fim, BIA)]) expect(recebida(t)).toEqual(t);
  });

  it('o acerto diz quem acertou, e ninguém marca a proibida durante a vez', () => {
    const pode = (jogador: number, resultado: 'hit' | 'skipped' | 'foul', quem?: number) =>
      podeJogarProibida(state, jogador, {
        vez: state.turns.turnNumber,
        jogada: { tipo: 'palavra', indice: 0, resultado, quem },
      });
    expect(pode(ANA, 'hit', BIA)).toBe(true);
    expect(pode(ANA, 'skipped')).toBe(true);
    for (const quem of [undefined, ANA, DUDA]) expect(pode(ANA, 'hit', quem)).toBe(false);
    expect(pode(BIA, 'hit', BIA)).toBe(false);
    for (const id of [ANA, BIA]) expect(pode(id, 'foul')).toBe(false);

    const jogada = { tipo: 'palavra', indice: 0, resultado: 'hit', quem: BIA } as const;
    const mensagem = mensagemProibida(tela(state, ANA)!, jogada);
    expect(lerMensagemProibida(JSON.parse(JSON.stringify(mensagem)))).toEqual(mensagem);
    const errada = { ...mensagem, jogada: { ...jogada, quem: 'Bia' } };
    expect(lerMensagemProibida(errada)).toBeNull();
  });

  it('avisa quem adivinha quando as palavras são do grupo (PRO-07.5)', () => {
    const { proibida } = state;
    const doGrupo = { ...state, proibida: { ...proibida!, bank: [] } };
    expect(tela(doGrupo, BIA)?.semTimes?.doGrupo).toBe(true);
    expect(tela(state, BIA)?.semTimes?.doGrupo).toBe(false);
  });

  it('cabe no limite da sala com 25 jogadores de nome longo', () => {
    const players = Array.from({ length: 25 }, (_, i) => i + 1);
    const longos = Object.fromEntries(players.map((id) => [id, 'ã'.repeat(30)]));
    const cores = Object.fromEntries(players.map((id) => [id, id]));
    let cheia = beginForbiddenTurn(novaSolo({}, players), palavra('ã'.repeat(40)));
    for (let i = 0; i < 100; i++) {
      cheia = markForbiddenWord(cheia, 'hit', palavra('ã'.repeat(40)), 1000, 2);
    }
    for (const s of [cheia, endForbiddenTurn(cheia)]) {
      const texto = JSON.stringify(telaProibida(7, s, 1, longos, 5000, 1000, cores));
      expect(bytesUtf8(texto)).toBeLessThan(MAX_BYTES_HOST - 200);
    }
  });
});
