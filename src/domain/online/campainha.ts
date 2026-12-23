/**
 * Campainha online (RF-19, docs/requisitos/funcionalidades/campainha.md): cada jogador aperta no
 * próprio aparelho. A ordem é a de chegada na sala (RF-19.3), inclusive para o toque do host, que
 * também passa por ela. O host guarda a rodada e manda a mesma ordem para todos.
 */
import type { PlayerId } from '../teams';
import { corDoLobby } from './impostor';
import type { JogadorLobby } from './lobby';

/** `rodada` identifica a rodada: um toque que chega atrasado, de outra rodada, não conta. */
export type CampainhaOnline = { rodada: number; ordem: PlayerId[] };

export type AcaoCampainha =
  { tipo: 'apertar'; jogador: PlayerId; rodada: number } | { tipo: 'zerar' };

/** Tela da campainha no aparelho de um convidado (RF-14.14). */
export type TelaCampainha = {
  tela: 'campainha';
  nome: string;
  rodada: number;
  /** Quem já apertou, do primeiro ao último. */
  ordem: JogadorLobby[];
  /** Lugar do dono do aparelho na ordem, a partir de 1. `null` se ainda não apertou. */
  posicao: number | null;
};

/**
 * Rodada nova. O número parte do relógio para não repetir o de uma campainha aberta antes, de
 * onde ainda pode chegar um toque.
 */
export function novaCampainha(agora: number): CampainhaOnline {
  return { rodada: agora, ordem: [] };
}

/** RF-19.2, RF-19.4: vale o primeiro toque de cada um na rodada; "Zerar" abre a próxima. */
export function jogarCampainha(estado: CampainhaOnline, acao: AcaoCampainha): CampainhaOnline {
  if (acao.tipo === 'zerar') return { rodada: estado.rodada + 1, ordem: [] };
  if (acao.rodada !== estado.rodada || estado.ordem.includes(acao.jogador)) return estado;
  return { ...estado, ordem: [...estado.ordem, acao.jogador] };
}

/** `null` se o jogador não está mais na sessão. */
export function telaCampainha(
  estado: CampainhaOnline,
  jogador: PlayerId,
  jogadores: JogadorLobby[],
): TelaCampainha | null {
  const dono = jogadores.find(({ id }) => id === jogador);
  if (!dono) return null;
  const lugar = estado.ordem.indexOf(jogador);
  return {
    tela: 'campainha',
    nome: dono.name,
    rodada: estado.rodada,
    ordem: estado.ordem.map(
      (id) => jogadores.find((j) => j.id === id) ?? { id, name: 'Jogador removido' },
    ),
    posicao: lugar < 0 ? null : lugar + 1,
  };
}

type MensagemCampainha = { acao: 'campainha'; rodada: number };

export function mensagemCampainha(rodada: number): MensagemCampainha {
  return { acao: 'campainha', rodada };
}

const inteiro = (valor: unknown): valor is number => Number.isSafeInteger(valor);

/** RF-14.13: o host confere o toque recebido. `null` se não for um toque da campainha. */
export function lerMensagemCampainha(dados: unknown): MensagemCampainha | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const { acao, rodada } = dados as Record<string, unknown>;
  return acao === 'campainha' && inteiro(rodada) ? { acao, rodada } : null;
}

/** Lê a tela no aparelho do convidado. `null` se estiver fora do formato. */
export function lerTelaCampainha(d: Record<string, unknown>): TelaCampainha | null {
  const { nome, rodada, posicao } = d;
  if (typeof nome !== 'string' || !inteiro(rodada) || !Array.isArray(d.ordem)) return null;
  const ordem: JogadorLobby[] = [];
  for (const item of d.ordem) {
    if (typeof item !== 'object' || item === null) return null;
    const { id, name, cor } = item as Record<string, unknown>;
    if (!inteiro(id) || typeof name !== 'string') return null;
    ordem.push({ id, name, ...corDoLobby(cor) });
  }
  if (posicao !== null && !(inteiro(posicao) && posicao >= 1 && posicao <= ordem.length)) {
    return null;
  }
  return { tela: 'campainha', nome, rodada, ordem, posicao };
}
