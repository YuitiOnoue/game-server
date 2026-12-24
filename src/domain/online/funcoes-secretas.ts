/**
 * Funções secretas no modo online (RF-07.8, docs/requisitos/funcionalidades/funcoes-secretas.md):
 * cada aparelho recebe só a função do dono. A distribuição continua no host, com as regras de
 * `src/domain/secret-roles.ts`; aqui só se decide a tela de cada um (RF-14.8).
 */
import { pendingRoles, rolesDealt, type RolesState } from '../secret-roles';
import { corDoLobby } from './impostor';

type FuncaoDe = { id: number; nome: string; cor?: number; funcao: string };

export type TelaFuncoes = {
  tela: 'funcoes-secretas';
  nome: string;
  cor?: number;
  /** Distribuição mostrada: o aviso "já vi" de uma não vale na seguinte. */
  distribuicao: number;
  fase:
    /** `visto`: o host já sabe que o dono viu. `prontos`: todos viram, o grupo pode jogar. */
    | { tipo: 'ver'; funcao: string; visto: boolean; prontos: boolean }
    /** RF-07.6: o host mostrou as funções de todos. */
    | { tipo: 'todas'; funcoes: FuncaoDe[] };
};

type Cores = Readonly<Partial<Record<number, number>>>;

/** Tela de um jogador. `null` se ele não está nesta distribuição (entrou depois). */
export function telaFuncoes(
  state: RolesState,
  jogador: number,
  cores: Cores = {},
): TelaFuncoes | null {
  const dono = state.players.find(({ id }) => id === jogador);
  if (!rolesDealt(state) || !dono) return null;
  const base = {
    tela: 'funcoes-secretas' as const,
    nome: dono.name,
    ...corDoLobby(cores[jogador]),
    distribuicao: state.deal ?? 0,
  };
  if (state.revealed) {
    const funcoes = state.players.map(({ id, name, role }) => ({
      id,
      nome: name,
      ...corDoLobby(cores[id]),
      funcao: role,
    }));
    return { ...base, fase: { tipo: 'todas', funcoes } };
  }
  const faltam = pendingRoles(state);
  return {
    ...base,
    fase: {
      tipo: 'ver',
      funcao: dono.role,
      visto: !faltam.some(({ id }) => id === jogador),
      prontos: faltam.length === 0,
    },
  };
}

export type MensagemFuncoes = { acao: 'funcoes-vi'; distribuicao: number };

export function mensagemFuncoes(distribuicao: number): MensagemFuncoes {
  return { acao: 'funcoes-vi', distribuicao };
}

/** RF-14.13: `null` se não for o aviso de quem viu a função. */
export function lerMensagemFuncoes(dados: unknown): MensagemFuncoes | null {
  if (!objeto(dados) || dados.acao !== 'funcoes-vi' || !natural(dados.distribuicao)) return null;
  return mensagemFuncoes(dados.distribuicao);
}

const objeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null;
const natural = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0;

function lerFuncaoDe(valor: unknown): FuncaoDe | null {
  if (!objeto(valor) || !natural(valor.id)) return null;
  const { id, nome, funcao } = valor;
  if (typeof nome !== 'string' || typeof funcao !== 'string') return null;
  return { id, nome, ...corDoLobby(valor.cor), funcao };
}

/** Lê a tela no aparelho do convidado. `null` se estiver fora do formato. */
export function lerTelaFuncoes(dados: Record<string, unknown>): TelaFuncoes | null {
  const { nome, distribuicao, fase } = dados;
  if (typeof nome !== 'string' || !natural(distribuicao) || !objeto(fase)) return null;
  const base = {
    tela: 'funcoes-secretas' as const,
    nome,
    ...corDoLobby(dados.cor),
    distribuicao,
  };
  if (fase.tipo === 'ver') {
    const { funcao, visto, prontos } = fase;
    if (typeof funcao !== 'string' || typeof visto !== 'boolean' || typeof prontos !== 'boolean') {
      return null;
    }
    return { ...base, fase: { tipo: 'ver', funcao, visto, prontos } };
  }
  if (fase.tipo !== 'todas' || !Array.isArray(fase.funcoes)) return null;
  const funcoes = (fase.funcoes as unknown[]).map(lerFuncaoDe);
  if (!funcoes.every((f) => f !== null)) return null;
  return { ...base, fase: { tipo: 'todas', funcoes } };
}
