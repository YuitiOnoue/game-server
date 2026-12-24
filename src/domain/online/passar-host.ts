/**
 * Passar o host para outro aparelho (RF-14.15): a sessão vai pela sala, do host para o convidado
 * escolhido, em partes que cabem no limite de uma mensagem. TypeScript puro.
 */
import { chaveValida, idPublicoValido } from './protocolo';

/**
 * Tamanho de cada parte, em unidades de texto. Uma unidade vira no máximo 3 bytes na mensagem
 * (acento, emoji ou aspas com barra), o que deixa folga em MAX_BYTES_HOST.
 */
export const TAMANHO_PARTE = 5000;
/** Limite de partes: 2 milhões de caracteres, bem acima de uma sessão comum. */
export const MAX_PARTES = 400;

export type ParteSessao = { parte: number; total: number; texto: string };

/** O que o novo host precisa para assumir a sala. Ids de jogador são os do aparelho antigo. */
export type PacoteHost = {
  /** Chave provisória, que o novo host troca pela dele ao assumir (RF-14.13). */
  chave: string;
  /** Jogador do novo host. */
  hostId: number;
  /** Aparelho → jogador dos outros convidados (RF-14.9). */
  ligacoes: Record<string, number>;
  /** Conferida ao gravar, como a cópia de segurança. */
  sessao: unknown;
};

/** `null` se a sessão for grande demais para a sala. */
export function dividir(pacote: PacoteHost): ParteSessao[] | null {
  const texto = JSON.stringify(pacote);
  const total = Math.ceil(texto.length / TAMANHO_PARTE);
  if (total > MAX_PARTES) return null;
  return Array.from({ length: total }, (_, parte) => ({
    parte,
    total,
    texto: texto.slice(parte * TAMANHO_PARTE, (parte + 1) * TAMANHO_PARTE),
  }));
}

/** Lê uma parte da sessão mandada pelo host. `null` se for outra coisa (ex.: uma tela). */
export function lerParte(dados: unknown): ParteSessao | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const parteSessao = (dados as Record<string, unknown>).parteSessao;
  if (typeof parteSessao !== 'object' || parteSessao === null) return null;
  const { parte, total, texto } = parteSessao as Record<string, unknown>;
  if (
    !Number.isSafeInteger(parte) ||
    !Number.isSafeInteger(total) ||
    (parte as number) < 0 ||
    (parte as number) >= (total as number) ||
    (total as number) > MAX_PARTES ||
    typeof texto !== 'string' ||
    texto.length > TAMANHO_PARTE
  ) {
    return null;
  }
  return { parte: parte as number, total: total as number, texto };
}

/** Junta as partes na ordem em que chegam. */
export class JuntarPartes {
  private textos: string[] = [];

  /** Devolve o texto inteiro na última parte. A parte 0 recomeça (o host tentou de novo). */
  receber({ parte, total, texto }: ParteSessao): string | null {
    if (parte === 0) this.textos = [];
    if (parte !== this.textos.length) return null;
    this.textos.push(texto);
    return this.textos.length === total ? this.textos.join('') : null;
  }
}

export function lerPacote(texto: string): PacoteHost | null {
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof valor !== 'object' || valor === null) return null;
  const { chave, hostId, ligacoes, sessao } = valor as Record<string, unknown>;
  if (!chaveValida(chave) || !Number.isSafeInteger(hostId)) return null;
  if (typeof ligacoes !== 'object' || ligacoes === null) return null;
  const validas = Object.entries(ligacoes).every(
    ([aparelho, jogador]) => idPublicoValido(aparelho) && Number.isSafeInteger(jogador),
  );
  if (!validas) return null;
  return {
    chave,
    hostId: hostId as number,
    ligacoes: ligacoes as Record<string, number>,
    sessao,
  };
}
