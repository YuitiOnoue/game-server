/**
 * Ferramenta Palavras no modo online (RF-08.12, docs/requisitos/funcionalidades/palavras.md): a
 * palavra vai só para o aparelho de quem está na vez, e o grupo escreve o banco cada um no seu. O
 * sorteio continua no host; aqui só se decide a tela de cada um (RF-14.8).
 */
import type { DictionaryEntry } from '../dictionary';
import { groupWordsPerPlayer, MAX_GROUP_WORDS, prepareGroupWords } from '../group-words';
import { corDoLobby } from './impostor';
import type { JogadorLobby } from './lobby';

/** Palavra sorteada, já só com o que a tela pode mostrar. */
export type PalavraSorteada = {
  texto: string;
  /** Ausente nas palavras do grupo. Vazia é "Sem categoria". */
  categoria?: string;
  /** Só com "Mostrar palavras proibidas" ligado; vazia quando a palavra não tem nenhuma. */
  proibidas?: string[];
};

export type Sorteio = {
  palavra: PalavraSorteada;
  /** RF-08.3: todas já tinham saído, e a lista recomeçou. */
  recomecou: boolean;
  /** RF-08.8: era a última do banco do grupo. */
  acabou: boolean;
};

/** Opções do host: de onde sai cada palavra da vez. */
export type OrigemPalavras =
  | { tipo: 'grupo'; porJogador: number }
  | { tipo: 'dicionario'; categoria: string | null; proibidas: boolean };

/** Vez em andamento na sala, guardada no host. */
export type VezPalavras = Sorteio & {
  sessionId: number;
  codigo: string;
  jogador: number;
  /** Identifica a palavra: um pedido atrasado não troca a seguinte. */
  numero: number;
  /** O host trouxe a palavra para o próprio celular (RF-14.5). */
  aqui: boolean;
  origem: OrigemPalavras;
};

export function palavraDoDicionario(
  word: Pick<DictionaryEntry, 'text' | 'category' | 'forbidden'>,
  proibidas: boolean,
): PalavraSorteada {
  return {
    texto: word.text,
    categoria: word.category,
    ...(proibidas && { proibidas: word.forbidden }),
  };
}

/** Número da próxima palavra: sempre maior, mesmo depois de o host recarregar. */
export function proximoNumero(anterior: VezPalavras | null, agora: number): number {
  return Math.max(agora, (anterior?.numero ?? 0) + 1);
}

/** Quem vem depois na lista da sessão. `null` sem jogadores. */
export function proximoJogador(jogadores: readonly number[], atual: number): number | null {
  return jogadores[(jogadores.indexOf(atual) + 1) % jogadores.length] ?? null;
}

type Base = { nome: string; cor?: number };
export type TelaPalavras = Base & Sorteio & { tela: 'palavras'; numero: number };
export type TelaPalavrasEspera = Base & { tela: 'palavras-espera'; quem: JogadorLobby };
export type TelaPalavrasEscrever = Base & {
  tela: 'palavras-escrever';
  /** Rodada de palavras: uma resposta atrasada não vale para outra. */
  momento?: string;
  quantas: number;
  enviadas: boolean;
  tentativa: number;
  erro: string | null;
};

/** A palavra, só para o aparelho de quem está na vez. */
export function telaPalavras(
  vez: VezPalavras,
  jogador: number,
  jogadores: readonly JogadorLobby[],
): TelaPalavras | null {
  const dono = jogadores.find(({ id }) => id === jogador);
  if (!dono || vez.aqui || vez.jogador !== jogador) return null;
  const { numero, palavra, recomecou, acabou } = vez;
  return {
    tela: 'palavras',
    nome: dono.name,
    ...corDoLobby(dono.cor),
    numero,
    palavra,
    recomecou,
    acabou,
  };
}

/** Os outros aparelhos sabem de quem é a vez, nunca a palavra. */
export function telaPalavrasEspera(
  vez: VezPalavras,
  jogador: number,
  jogadores: readonly JogadorLobby[],
): TelaPalavrasEspera | null {
  const dono = jogadores.find(({ id }) => id === jogador);
  const quem = jogadores.find(({ id }) => id === vez.jogador);
  if (!dono || !quem) return null;
  return {
    tela: 'palavras-espera',
    nome: dono.name,
    ...corDoLobby(dono.cor),
    quem: { id: quem.id, name: quem.name, ...corDoLobby(quem.cor) },
  };
}

export const mensagemProxima = (numero: number) => ({ acao: 'palavras-proxima' as const, numero });
export const mensagemEscritas = (palavras: readonly string[]) => ({
  acao: 'palavras-escritas' as const,
  palavras,
});

const objeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null;
const natural = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0;
const textos = (valor: unknown): valor is string[] =>
  Array.isArray(valor) && valor.every((item) => typeof item === 'string');

/** RF-14.13: número da palavra que o convidado quer trocar. `null` se não for esse pedido. */
export function lerProxima(dados: unknown): number | null {
  return objeto(dados) && dados.acao === 'palavras-proxima' && natural(dados.numero)
    ? dados.numero
    : null;
}

/** RF-14.13: palavras escritas num aparelho. `null` se não for essa mensagem. */
export function lerEscritas(dados: unknown): string[] | null {
  if (!objeto(dados) || dados.acao !== 'palavras-escritas' || !textos(dados.palavras)) return null;
  return dados.palavras.length <= MAX_GROUP_WORDS ? dados.palavras : null;
}

/** Palavras de quem escreveu, com as regras do passa e repassa; `null` se alguma não vale. */
export function conferirEscritas(
  dados: unknown,
  anteriores: readonly string[],
  quantas: number,
): string[] | null {
  const escritas = lerEscritas(dados);
  return escritas && prepareGroupWords(anteriores, escritas, quantas);
}

function lerPalavra(valor: unknown): PalavraSorteada | null {
  if (!objeto(valor) || typeof valor.texto !== 'string') return null;
  const { texto, categoria, proibidas } = valor;
  if (categoria !== undefined && typeof categoria !== 'string') return null;
  if (proibidas !== undefined && !textos(proibidas)) return null;
  return {
    texto,
    ...(categoria !== undefined && { categoria }),
    ...(proibidas !== undefined && { proibidas }),
  };
}

function lerOrigem(valor: unknown): OrigemPalavras | null {
  if (!objeto(valor)) return null;
  if (valor.tipo === 'grupo') {
    const porJogador = groupWordsPerPlayer(valor.porJogador);
    return porJogador === undefined ? null : { tipo: 'grupo', porJogador };
  }
  const { categoria, proibidas } = valor;
  if (valor.tipo !== 'dicionario' || typeof proibidas !== 'boolean') return null;
  if (categoria !== null && typeof categoria !== 'string') return null;
  return { tipo: 'dicionario', categoria, proibidas };
}

/** Lê a vez guardada no aparelho do host (RF-14.9). `null` se não houver ou estiver fora do formato. */
export function lerVez(texto: string | null): VezPalavras | null {
  if (!texto) return null;
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!objeto(valor)) return null;
  const { sessionId, codigo, jogador, numero, aqui, recomecou, acabou } = valor;
  const palavra = lerPalavra(valor.palavra);
  const origem = lerOrigem(valor.origem);
  if (
    !palavra ||
    !origem ||
    !natural(sessionId) ||
    typeof codigo !== 'string' ||
    !natural(jogador) ||
    !natural(numero) ||
    typeof aqui !== 'boolean' ||
    typeof recomecou !== 'boolean' ||
    typeof acabou !== 'boolean'
  ) {
    return null;
  }
  return { sessionId, codigo, jogador, numero, aqui, palavra, recomecou, acabou, origem };
}

/** Lê a tela no aparelho do convidado. `null` se estiver fora do formato. */
export function lerTelaPalavras(
  dados: Record<string, unknown>,
): TelaPalavras | TelaPalavrasEspera | TelaPalavrasEscrever | null {
  const { nome } = dados;
  if (typeof nome !== 'string') return null;
  const base = { nome, ...corDoLobby(dados.cor) };
  if (dados.tela === 'palavras') {
    const { numero, recomecou, acabou } = dados;
    const palavra = lerPalavra(dados.palavra);
    if (!palavra || !natural(numero)) return null;
    if (typeof recomecou !== 'boolean' || typeof acabou !== 'boolean') return null;
    return { tela: 'palavras', ...base, numero, palavra, recomecou, acabou };
  }
  if (dados.tela === 'palavras-espera') {
    const { quem } = dados;
    if (!objeto(quem) || !natural(quem.id) || typeof quem.name !== 'string') return null;
    return {
      tela: 'palavras-espera',
      ...base,
      quem: { id: quem.id, name: quem.name, ...corDoLobby(quem.cor) },
    };
  }
  if (dados.tela !== 'palavras-escrever') return null;
  const { momento, quantas, enviadas, tentativa, erro } = dados;
  if (
    !natural(quantas) ||
    quantas < 1 ||
    quantas > MAX_GROUP_WORDS ||
    typeof enviadas !== 'boolean' ||
    !natural(tentativa) ||
    (erro !== null && typeof erro !== 'string')
  ) {
    return null;
  }
  return {
    tela: 'palavras-escrever',
    ...base,
    ...(typeof momento === 'string' && { momento }),
    quantas,
    enviadas,
    tentativa,
    erro,
  };
}
