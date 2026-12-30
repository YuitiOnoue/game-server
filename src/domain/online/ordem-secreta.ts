import {
  confirmSecretOrderNumber,
  MAX_SECRET_ORDER_PLAYERS,
  secretOrderWon,
  type SecretOrderRound,
} from '../ordem-secreta';
import { corDoLobby } from './impostor';
import { natural, objeto } from './validacao';

type NomeNaOrdem = { id: number; nome: string; cor?: number; numero?: number };

export type TelaOrdemSecreta = {
  tela: 'ordem-secreta';
  rodada: number;
  tema: string;
  fase:
    | { tipo: 'distribuir'; numero: number; visto: boolean; faltam: number }
    | { tipo: 'ordenar' | 'revelar'; numero: number; ordem: NomeNaOrdem[] }
    | { tipo: 'fim'; ordem: NomeNaOrdem[]; venceu: boolean };
};

export type MensagemOrdemSecreta = { acao: 'ordem-secreta-vi'; rodada: number };

/** ORD-05: cada aparelho recebe o próprio número e só as posições já reveladas. */
export function telaOrdemSecreta(
  rodada: number,
  state: SecretOrderRound,
  jogador: number,
  cores: Readonly<Partial<Record<number, number>>> = {},
): TelaOrdemSecreta | null {
  const dono = state.players.find(({ id }) => id === jogador);
  if (!state.online || !dono) return null;
  const base = { tela: 'ordem-secreta' as const, rodada, tema: state.theme };
  if (state.phase === 'distribuir') {
    return {
      ...base,
      fase: {
        tipo: 'distribuir',
        numero: dono.number,
        visto: state.online.seen.includes(jogador),
        faltam: state.players.length - state.dealt,
      },
    };
  }
  const ordem = state.order.map((indice, posicao) => {
    const { id, name: nome, number: numero } = state.players[indice];
    // RF-01.15: a cor pertence ao ID, não à posição proposta. O número oculto não é enviado.
    const jogador = { id, nome, ...corDoLobby(cores[id]) };
    return posicao < state.revealed ? { ...jogador, numero } : jogador;
  });
  if (state.phase === 'fim') {
    return { ...base, fase: { tipo: 'fim', ordem, venceu: secretOrderWon(state) === true } };
  }
  return { ...base, fase: { tipo: state.phase, ordem, numero: dono.number } };
}

const positivo = (valor: unknown): valor is number => natural(valor) && valor > 0;
const numeroDoJogo = (valor: unknown): valor is number =>
  positivo(valor) && valor <= MAX_SECRET_ORDER_PLAYERS;

export function confirmarOrdemPelaSala(
  state: SecretOrderRound,
  codigo: string,
  rodada: number,
  jogador: number,
  dados: unknown,
): SecretOrderRound {
  if (
    state.online?.roomCode !== codigo ||
    !objeto(dados) ||
    dados.acao !== 'ordem-secreta-vi' ||
    dados.rodada !== rodada
  ) {
    return state;
  }
  return confirmSecretOrderNumber(state, jogador);
}

function lerNomeNaOrdem(valor: unknown): NomeNaOrdem | null {
  if (!objeto(valor) || !positivo(valor.id) || typeof valor.nome !== 'string') return null;
  const { id, nome, numero } = valor;
  const jogador = { id, nome, ...corDoLobby(valor.cor) };
  if (numero === undefined) return jogador;
  return numeroDoJogo(numero) ? { ...jogador, numero } : null;
}

export function lerTelaOrdemSecreta(dados: Record<string, unknown>): TelaOrdemSecreta | null {
  const { rodada, tema, fase } = dados;
  if (!positivo(rodada) || typeof tema !== 'string' || !objeto(fase)) return null;
  const base = { tela: 'ordem-secreta' as const, rodada, tema };
  const { tipo, numero } = fase;
  if (tipo === 'distribuir') {
    const { visto, faltam } = fase;
    if (!numeroDoJogo(numero) || typeof visto !== 'boolean' || !numeroDoJogo(faltam)) return null;
    return { ...base, fase: { tipo, numero, visto, faltam } };
  }
  if (!Array.isArray(fase.ordem)) return null;
  const ordem = fase.ordem.map(lerNomeNaOrdem);
  if (!ordem.every((nome) => nome !== null)) return null;
  if (tipo === 'fim' && typeof fase.venceu === 'boolean') {
    return { ...base, fase: { tipo, ordem, venceu: fase.venceu } };
  }
  if ((tipo === 'ordenar' || tipo === 'revelar') && numeroDoJogo(numero)) {
    return { ...base, fase: { tipo, numero, ordem } };
  }
  return null;
}
