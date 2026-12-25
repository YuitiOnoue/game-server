import { applyAction, createMatch, removePlayerFromMatch, type MatchState } from '../match';
import {
  callStopFromDevice,
  closeStopRound,
  DEFAULT_STOP_CONFIG,
  drawStopLetter,
  markStopAnswer,
  saveStopAnswers,
  stopMatchConfig,
  type StopConfig,
} from '../stop';
import { lerTelaConvidado } from './lobby';
import { lerMensagemStop, mensagemStop, telaStop, type TelaStop } from './stop';

const NOMES: Record<number, string> = { 1: 'Ana', 2: 'Bia', 3: 'Caio' };
const pessoa = (id: number) => ({ nome: NOMES[id], cor: id });
const APARELHOS = [1, 2];

function comecar(mudar: Partial<StopConfig> = {}): MatchState {
  const config = { ...DEFAULT_STOP_CONFIG, categories: ['Nome', 'Cor'], ...mudar };
  const criada = createMatch({
    config: stopMatchConfig(config),
    players: [1, 2, 3],
    teams: [],
    stop: { config, used: [], round: null },
  });
  if (!criada.ok) throw new Error(criada.error);
  return criada.match;
}

const sortear = (state: MatchState) => drawStopLetter(state, () => 0, { now: 0 });

/** Tela como chega ao aparelho, depois de ir e voltar pela sala. */
function tela(state: MatchState, jogador: number, agora = 0): TelaStop {
  const enviada = telaStop(7, state, jogador, pessoa, agora);
  const lida = lerTelaConvidado(JSON.parse(JSON.stringify(enviada)));
  expect(lida).toEqual(enviada);
  return lida as TelaStop;
}

describe('Stop online: tela de cada um (STP-05, RF-14.8)', () => {
  it('na escrita, cada um recebe só as próprias respostas', () => {
    const state = saveStopAnswers(sortear(comecar()), 2, ['Amora', ''], false);
    expect(tela(state, 2, 50_000)).toMatchObject({
      momento: '7:1:A',
      letra: 'A',
      fase: { tipo: 'escrever', restanteMs: 70_000, respostas: ['Amora', ''] },
    });
    expect(JSON.stringify(tela(state, 1))).not.toContain('Amora');
  });

  it('leva ao aparelho a escolha do som; um host de antes da opção toca (STP-01.8)', () => {
    expect(tela(sortear(comecar()), 2).som).toBe(true);
    expect(tela(sortear(comecar({ sound: false })), 2).som).toBe(false);
    const { som: _som, ...antiga } = tela(sortear(comecar()), 2);
    expect(lerTelaConvidado(antiga)).toMatchObject({ som: true });
  });

  it('depois do "Stop!", pede as respostas a quem falta e mostra a conferência aos outros', () => {
    let state = callStopFromDevice(sortear(comecar()), 2, ['Alice', 'Azul'], APARELHOS);
    expect(tela(state, 1).fase).toEqual({ tipo: 'entregar', respostas: ['', ''] });
    expect(tela(state, 2).fase).toMatchObject({
      tipo: 'conferir',
      categoria: 0,
      parou: { nome: 'Bia' },
      linhas: [
        { nome: 'Ana', resposta: { tipo: 'chegando' }, pontos: 0 },
        { nome: 'Bia', resposta: { tipo: 'escrita', texto: 'Alice' }, pontos: 10 },
        { nome: 'Caio', resposta: { tipo: 'papel' }, pontos: 10 },
      ],
    });
    state = markStopAnswer(saveStopAnswers(state, 1, ['alice', ''], true), 0, 3, 0);
    expect(tela(state, 1).fase).toMatchObject({
      linhas: [{ pontos: 5 }, { pontos: 5 }, { pontos: 0 }],
    });
  });

  it('entre as rodadas pergunta se joga mais uma, e no fim mostra a colocação (STP-01.7)', () => {
    const inicio = comecar({ rounds: null });
    expect(tela(inicio, 1).fase).toEqual({ tipo: 'esperar', pergunta: false });
    const state = closeStopRound(
      callStopFromDevice(sortear(inicio), 2, ['Alice', 'Azul'], APARELHOS),
    );
    expect(tela(state, 1)).toMatchObject({
      rodada: 2,
      rodadas: null,
      letra: null,
      fase: { tipo: 'esperar', pergunta: true },
    });
    const fim = tela(applyAction(state, { type: 'finish' }), 1);
    expect(fim.fase).toEqual({ tipo: 'fim', vencedores: ['Bia', 'Caio'], empate: true });
    expect(fim.placar[0]).toMatchObject({ nome: 'Bia', pontos: 20, posicao: 1 });
    const parado = tela(applyAction(state, { type: 'finish', stopped: true }), 1);
    expect(parado.placar[0].posicao).toBeUndefined();
  });

  it('não manda tela a quem está fora da partida ou saiu', () => {
    const state = removePlayerFromMatch(sortear(comecar()), 2, 'Bia');
    expect(telaStop(7, state, 2, pessoa, 0)).toBeNull();
    expect(telaStop(7, state, 9, pessoa, 0)).toBeNull();
  });

  it('uma rodada começada no papel segue no celular do host', () => {
    const state = drawStopLetter(comecar(), () => 0);
    expect(tela(state, 1).fase).toEqual({ tipo: 'esperar', pergunta: false });
  });

  it('confere o formato das mensagens e das telas (RF-14.13)', () => {
    const mensagem = mensagemStop({ momento: '7:1:A' }, 'parar', ['Alice', 'Azul']);
    expect(lerMensagemStop(JSON.parse(JSON.stringify(mensagem)))).toEqual(mensagem);
    for (const ruim of [
      null,
      { ...mensagem, acao: 'outra' },
      { ...mensagem, momento: 1 },
      { ...mensagem, jogada: 'fechar' },
      { ...mensagem, respostas: ['a'.repeat(41)] },
      { ...mensagem, respostas: Array(13).fill('a') },
      { ...mensagem, respostas: [1] },
    ]) {
      expect(lerMensagemStop(ruim)).toBeNull();
    }
    const boa = telaStop(7, sortear(comecar()), 1, pessoa, 0)!;
    for (const fase of [
      { tipo: 'outra' },
      { tipo: 'escrever', restanteMs: -1, respostas: ['', ''] },
      { tipo: 'entregar', respostas: [''] },
      { tipo: 'conferir', categoria: 2, parou: null, linhas: [] },
      { tipo: 'conferir', categoria: 0, parou: null, linhas: [{ nome: 'Ana', resposta: null }] },
    ]) {
      expect(lerTelaConvidado({ ...boa, fase })).toBeNull();
    }
  });
});
