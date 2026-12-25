/**
 * Ferramentas que os convidados acompanham (RF-06.15, RF-06.16, RF-02.11, RF-16.8): Dados e moeda,
 * Roleta, Sortear times e Sortear personagens. O host sorteia e guarda; aqui só se decide o que cada
 * aparelho vê. Nos dados, cada um também pode rolar no próprio celular.
 */
import type { CharacterResult } from '../characters';
import { formatRoll, type RollGroup, type RollResult } from '../dice';
import type { PlayerId } from '../teams';
import type { JogadorLobby } from './lobby';
import { bytesUtf8, MAX_BYTES_HOST } from './protocolo';

/** Cor de cada jogador citado na tela (RF-01.15), pelo id. */
export type CoresOnline = Record<number, number>;

/** Folga para o envelope da sala e para o nome do dono, que entram depois. */
const MAX_BYTES_TELA = MAX_BYTES_HOST - 1024;

/** Quantas jogadas antigas aparecem embaixo da última. */
export const MAX_ANTERIORES = 8;
const MAX_TEXTO_ANTERIOR = 160;

/** A tela cabe numa mensagem da sala? Uma maior que o limite derrubaria a conexão (RF-14.13). */
export function cabeNaSala(tela: unknown): boolean {
  return bytesUtf8(JSON.stringify(tela)) <= MAX_BYTES_TELA;
}

/** Jogada de dados feita com a tela de resultado aberta. `quem` nulo: não se sabe quem rolou. */
export type JogadaDados = RollResult & { id: number; quem: PlayerId | null };

export type UltimaJogada = {
  id: number;
  quem: string | null;
  /** Foi o dono do aparelho. */
  minha: boolean;
  /** `null` quando a jogada não cabe numa mensagem da sala. */
  groups: RollGroup[] | null;
  total: number | null;
};

export type TelaDados = {
  tela: 'dados';
  /** Ex.: "2×d6 + 1×Moeda". Vazia enquanto o host não escolheu nada. */
  selecao: string;
  /** `null` enquanto o host escolhe os dados. */
  rolagem: {
    /** Uma jogada atrasada não vale para outra escolha de dados. */
    momento: string;
    /** Quantas vezes o dono do aparelho já rolou: um toque repetido não rola de novo. */
    minhas: number;
    ultima: UltimaJogada | null;
    anteriores: { id: number; quem: string | null; texto: string }[];
  } | null;
  cores: CoresOnline;
};

export type OpcaoRoleta = { name: string; id?: number };

export type TelaRoleta = {
  tela: 'roleta';
  opcoes: OpcaoRoleta[];
  giro: { numero: number; index: number; girando: boolean } | null;
  /** Só na roleta sem reposição. */
  restam: { faltam: number; total: number } | null;
  cores: CoresOnline;
};

export type TelaTimes = {
  tela: 'times';
  eu: PlayerId;
  times: { playerId: number; name: string }[][];
  /** Sorteio ranqueado: a força dos times, como no host. */
  resumo: string | null;
  cores: CoresOnline;
};

export type TelaPersonagens = {
  tela: 'personagens';
  eu: PlayerId;
  lista: string;
  resultados: CharacterResult[];
  cores: CoresOnline;
};

export type TelaFerramenta = TelaDados | TelaRoleta | TelaTimes | TelaPersonagens;

/** Só as cores de quem aparece na tela. */
function coresDe(
  ids: readonly (number | undefined)[],
  jogadores: readonly JogadorLobby[],
): CoresOnline {
  const citados = new Set(ids);
  return Object.fromEntries(
    jogadores.flatMap(({ id, cor }) => (cor !== undefined && citados.has(id) ? [[id, cor]] : [])),
  );
}

/** O host ainda está na tela Dados e moeda. */
export function telaEscolhaDados(selecao: string): TelaDados {
  return { tela: 'dados', selecao, rolagem: null, cores: {} };
}

/** Quantas vezes o jogador já rolou nesta tela. */
export function rolagensDe(jogadas: readonly JogadaDados[], jogador: PlayerId): number {
  return jogadas.filter(({ quem }) => quem === jogador).length;
}

function encurtar(texto: string): string {
  return texto.length > MAX_TEXTO_ANTERIOR ? `${texto.slice(0, MAX_TEXTO_ANTERIOR - 1)}…` : texto;
}

/** Jogada numa linha, com a soma quando há mais de um valor numérico. */
export function textoDaJogada({ groups, total }: RollResult): string {
  const valores = groups.reduce((soma, group) => soma + group.values.length, 0);
  return encurtar(formatRoll(groups)) + (total !== null && valores > 1 ? ` (soma ${total})` : '');
}

/** Jogadas antes da última, da mais recente para a mais antiga. */
export function jogadasAnteriores(jogadas: readonly JogadaDados[]): JogadaDados[] {
  return jogadas.slice(0, -1).slice(-MAX_ANTERIORES).reverse();
}

/** `jogadas` vai da primeira à última. */
export function telaRolagem(
  momento: string,
  selecao: string,
  jogadas: readonly JogadaDados[],
  jogador: PlayerId,
  jogadores: readonly JogadorLobby[],
): TelaDados {
  const nome = (id: number | null) => jogadores.find((j) => j.id === id)?.name ?? null;
  const ultima = jogadas.at(-1);
  const tela: TelaDados = {
    tela: 'dados',
    selecao,
    rolagem: {
      momento,
      minhas: rolagensDe(jogadas, jogador),
      ultima: ultima
        ? {
            id: ultima.id,
            quem: nome(ultima.quem),
            minha: ultima.quem === jogador,
            groups: ultima.groups,
            total: ultima.total,
          }
        : null,
      anteriores: jogadasAnteriores(jogadas).map((jogada) => ({
        id: jogada.id,
        quem: nome(jogada.quem),
        texto: textoDaJogada(jogada),
      })),
    },
    cores: coresDe(ultima?.groups.flatMap((group) => group.playerIds ?? []) ?? [], jogadores),
  };
  if (cabeNaSala(tela) || !tela.rolagem?.ultima) return tela;
  return {
    ...tela,
    rolagem: { ...tela.rolagem, ultima: { ...tela.rolagem.ultima, groups: null } },
  };
}

export function telaRoleta(
  { opcoes, giro, restam }: Pick<TelaRoleta, 'opcoes' | 'giro' | 'restam'>,
  jogadores: readonly JogadorLobby[],
): TelaRoleta {
  return {
    tela: 'roleta',
    opcoes,
    giro,
    restam,
    cores: coresDe(
      opcoes.map(({ id }) => id),
      jogadores,
    ),
  };
}

export function telaTimes(
  times: TelaTimes['times'],
  resumo: string | null,
  eu: PlayerId,
  jogadores: readonly JogadorLobby[],
): TelaTimes {
  return {
    tela: 'times',
    eu,
    times: times.map((time) => time.map(({ playerId, name }) => ({ playerId, name }))),
    resumo,
    cores: coresDe(
      times.flat().map(({ playerId }) => playerId),
      jogadores,
    ),
  };
}

export function telaPersonagens(
  lista: string,
  resultados: CharacterResult[],
  eu: PlayerId,
  jogadores: readonly JogadorLobby[],
): TelaPersonagens {
  return {
    tela: 'personagens',
    eu,
    lista,
    resultados,
    cores: coresDe(
      resultados.map(({ playerId }) => playerId),
      jogadores,
    ),
  };
}

type PedidoRolar = { acao: 'dados-rolar'; momento: string; minhas: number };

export function mensagemRolar(momento: string, minhas: number): PedidoRolar {
  return { acao: 'dados-rolar', momento, minhas };
}

const objeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown): v is string => typeof v === 'string';
const inteiro = (v: unknown): v is number => Number.isSafeInteger(v);
const natural = (v: unknown): v is number => inteiro(v) && v >= 0;
const listaDe = <T>(v: unknown, item: (i: unknown) => i is T): v is T[] =>
  Array.isArray(v) && v.every(item);

/** RF-14.13: pedido para rolar os dados. `null` se não for um. */
export function lerRolar(dados: unknown): PedidoRolar | null {
  if (!objeto(dados)) return null;
  const { acao, momento, minhas } = dados;
  return acao === 'dados-rolar' && texto(momento) && natural(minhas)
    ? { acao, momento, minhas }
    : null;
}

function lerCores(v: unknown): CoresOnline | null {
  return objeto(v) && Object.values(v).every(natural) ? (v as CoresOnline) : null;
}

const ehGrupo = (v: unknown): v is RollGroup =>
  objeto(v) &&
  texto(v.label) &&
  listaDe(v.values, texto) &&
  typeof v.summable === 'boolean' &&
  (v.playerIds === undefined || listaDe(v.playerIds, inteiro));

const ehUltima = (v: unknown): v is UltimaJogada =>
  objeto(v) &&
  inteiro(v.id) &&
  (v.quem === null || texto(v.quem)) &&
  typeof v.minha === 'boolean' &&
  (v.groups === null || listaDe(v.groups, ehGrupo)) &&
  (v.total === null || inteiro(v.total));

const ehAnterior = (v: unknown): v is { id: number; quem: string | null; texto: string } =>
  objeto(v) && inteiro(v.id) && (v.quem === null || texto(v.quem)) && texto(v.texto);

const ehRolagem = (v: unknown): v is NonNullable<TelaDados['rolagem']> =>
  objeto(v) &&
  texto(v.momento) &&
  natural(v.minhas) &&
  (v.ultima === null || ehUltima(v.ultima)) &&
  listaDe(v.anteriores, ehAnterior);

const ehOpcao = (v: unknown): v is OpcaoRoleta =>
  objeto(v) && texto(v.name) && (v.id === undefined || inteiro(v.id));

const ehMembro = (v: unknown): v is { playerId: number; name: string } =>
  objeto(v) && inteiro(v.playerId) && texto(v.name);

const ehTime = (v: unknown): v is { playerId: number; name: string }[] => listaDe(v, ehMembro);

const ehPersonagem = (v: unknown): v is CharacterResult =>
  objeto(v) &&
  ehMembro(v) &&
  texto((v as Record<string, unknown>).character) &&
  typeof (v as Record<string, unknown>).repeated === 'boolean' &&
  ((v as Record<string, unknown>).teamIndex === null ||
    natural((v as Record<string, unknown>).teamIndex));

/** RF-02.11: o último sorteio, que vai junto da tela de espera. Fora do formato, fica de fora. */
export function lerSorteio(v: unknown): { sorteio?: TelaTimes } {
  const tela = objeto(v) ? lerTelaFerramenta(v) : null;
  return tela?.tela === 'times' ? { sorteio: tela } : {};
}

/** Lê a tela no aparelho do convidado. `null` se não for de uma ferramenta ou estiver fora do formato. */
export function lerTelaFerramenta(d: Record<string, unknown>): TelaFerramenta | null {
  const cores = lerCores(d.cores);
  if (!cores) return null;
  switch (d.tela) {
    case 'dados': {
      const { selecao, rolagem } = d;
      if (!texto(selecao) || (rolagem !== null && !ehRolagem(rolagem))) return null;
      return { tela: 'dados', selecao, rolagem, cores };
    }
    case 'roleta': {
      const { opcoes, giro, restam } = d;
      if (!listaDe(opcoes, ehOpcao)) return null;
      if (restam !== null && !(objeto(restam) && natural(restam.faltam) && natural(restam.total))) {
        return null;
      }
      if (
        giro !== null &&
        !(
          objeto(giro) &&
          inteiro(giro.numero) &&
          natural(giro.index) &&
          giro.index < opcoes.length &&
          typeof giro.girando === 'boolean'
        )
      ) {
        return null;
      }
      return {
        tela: 'roleta',
        opcoes,
        giro: giro as TelaRoleta['giro'],
        restam: restam as TelaRoleta['restam'],
        cores,
      };
    }
    case 'times': {
      const { eu, times, resumo } = d;
      if (!inteiro(eu) || !listaDe(times, ehTime) || (resumo !== null && !texto(resumo))) {
        return null;
      }
      return { tela: 'times', eu, times, resumo, cores };
    }
    case 'personagens': {
      const { eu, lista, resultados } = d;
      if (!inteiro(eu) || !texto(lista) || !listaDe(resultados, ehPersonagem)) return null;
      return { tela: 'personagens', eu, lista, resultados, cores };
    }
    default:
      return null;
  }
}
