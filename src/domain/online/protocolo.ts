/**
 * Protocolo da sala do modo online (RF-14, docs/requisitos/funcionalidades/modo-online.md).
 *
 * A sala (Durable Object da Cloudflare, pasta `worker/`) repassa mensagens entre o host e os
 * aparelhos dos convidados e guarda por um tempo os avisos de saída pendentes (RF-14.7). Ela não
 * conhece jogadores nem jogos: o host liga cada aparelho a um jogador e decide o que cada um vê
 * (RF-14.8). TypeScript puro, usado pelo app (host e convidado) e pelo Worker.
 */

/** Versão do protocolo. Sobe quando uma mensagem muda de formato. */
export const VERSAO_PROTOCOLO = 1;

/** Letras e números sem os que se confundem (0/O, 1/I): 32 símbolos (RF-14.2). */
export const ALFABETO_CODIGO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const TAMANHO_CODIGO = 5;

/** Chaves secretas (do host e de cada aparelho): 16 bytes em hexadecimal (RF-14.9, RF-14.13). */
export const BYTES_CHAVE = 16;

/** Limites da sala (RF-14.13). */
export const MAX_CONVIDADOS = 24;
/** Conexões abertas que ainda não se apresentaram: não ocupam lugar de host nem de convidado. */
export const MAX_NOVAS = 16;
export const MAX_BYTES_HOST = 16 * 1024;
/** Cabem 10 palavras com 5 proibidas cada, com acentos (PRO-06.7). */
export const MAX_BYTES_CONVIDADO = 8 * 1024;

/** Sem o host conectado por esse tempo, a sala fecha sozinha (RF-14.10). */
export const MINUTOS_SEM_HOST = 30;

/** "Está vivo?" respondido pela própria Cloudflare, sem acordar a sala. */
export const PING = 'ping';
export const PONG = 'pong';

/** Códigos de fechamento da conexão enviados pela sala (faixa 4000-4999, livre para apps). */
export const FECHAMENTO = {
  /** Outra conexão assumiu o mesmo papel (o host abriu em outro lugar, ou o aparelho reconectou). */
  substituida: 4000,
  /** O host fechou a sala, ou ela ficou tempo demais sem host. */
  encerrada: 4001,
  /** O host desligou este aparelho (RF-14.4). */
  desligado: 4002,
  /** Não há sala aberta com esse código. */
  naoExiste: 4003,
  /** Chave do host errada. */
  chaveInvalida: 4004,
  /** A sala já tem o máximo de convidados. */
  cheia: 4005,
  /** Mensagem fora do formato ou grande demais. */
  mensagemInvalida: 4006,
  /** A sala recebeu e confirmou a saída deste convidado (RF-14.4). */
  saiu: 4007,
  /** Conexão que não se apresentou e deu lugar a outra. O app tenta de novo. */
  semApresentacao: 4008,
  /** Mensagens demais em pouco tempo (RF-14.13). O app tenta de novo. */
  excesso: 4009,
} as const;

export type CodigoFechamento = (typeof FECHAMENTO)[keyof typeof FECHAMENTO];

/** Mensagens que chegam à sala. `dados` é o conteúdo do jogo, que a sala não lê. */
export type MensagemParaSala =
  /** `nova` troca a chave do host: quem assume a sala tranca o host anterior (RF-14.15). */
  | { t: 'ola-host'; v: number; chave: string; nova?: string }
  | { t: 'ola-convidado'; v: number; aparelho: string }
  | { t: 'para'; aparelho: string; dados: unknown }
  | { t: 'desligar'; aparelho: string }
  | { t: 'fechar' }
  /** Pede uma chave provisória para o novo host assumir a sala (RF-14.15). */
  | { t: 'convite-host' }
  /** Cancela a chave provisória: a passagem não deu certo. */
  | { t: 'cancelar-convite' }
  /** Jogada do próprio host: volta para ele na ordem em que a sala a recebeu (RF-19.3). */
  | { t: 'eco'; dados: unknown }
  | { t: 'sair' }
  | { t: 'enviar'; dados: unknown };

/** Mensagens que a sala envia. `aparelho` é o id público do aparelho, nunca a chave dele. */
export type MensagemDaSala =
  | { t: 'pronto-host'; aparelhos: string[] }
  | { t: 'pronto-convidado'; aparelho: string; host: boolean }
  | { t: 'entrou'; aparelho: string }
  | { t: 'saiu'; aparelho: string }
  | { t: 'de'; aparelho: string; dados: unknown }
  | { t: 'eco'; dados: unknown }
  /** Chave provisória, que só serve para assumir a sala trocando a chave (RF-14.15). */
  | { t: 'convite-host'; chave: string }
  | { t: 'dados'; dados: unknown }
  | { t: 'host'; conectado: boolean };

/** Papel de uma conexão: `novo` ainda não se apresentou. */
export type Papel = 'novo' | 'host' | 'convidado';

/** Mensagens que cada papel pode mandar. */
const PERMITIDAS: Record<Papel, readonly MensagemParaSala['t'][]> = {
  novo: ['ola-host', 'ola-convidado'],
  host: ['para', 'desligar', 'fechar', 'eco', 'convite-host', 'cancelar-convite'],
  convidado: ['enviar', 'sair'],
};

/** Tamanho máximo, em bytes, de uma mensagem de cada papel. */
export function maxBytes(papel: Papel): number {
  return papel === 'host' ? MAX_BYTES_HOST : MAX_BYTES_CONVIDADO;
}

/** Código de sala a partir de bytes aleatórios (um por símbolo; 256 é múltiplo de 32, sem viés). */
export function codigoDeBytes(bytes: Uint8Array): string {
  if (bytes.length < TAMANHO_CODIGO) throw new Error('Bytes insuficientes para o código');
  let codigo = '';
  for (let i = 0; i < TAMANHO_CODIGO; i++) codigo += ALFABETO_CODIGO[bytes[i] % 32];
  return codigo;
}

/**
 * Código digitado pela pessoa no formato da sala: maiúsculas, sem espaços nem hífen.
 * `null` se não for um código possível.
 */
export function normalizarCodigo(texto: string): string | null {
  const codigo = texto.toUpperCase().replace(/[\s-]/g, '');
  if (codigo.length !== TAMANHO_CODIGO) return null;
  for (const simbolo of codigo) if (!ALFABETO_CODIGO.includes(simbolo)) return null;
  return codigo;
}

/** Bytes em hexadecimal minúsculo. */
export function hex(bytes: Uint8Array): string {
  let texto = '';
  for (const byte of bytes) texto += byte.toString(16).padStart(2, '0');
  return texto;
}

/** Chave secreta a partir de bytes aleatórios. */
export function chaveDeBytes(bytes: Uint8Array): string {
  if (bytes.length < BYTES_CHAVE) throw new Error('Bytes insuficientes para a chave');
  return hex(bytes.subarray(0, BYTES_CHAVE));
}

export function chaveValida(chave: unknown): chave is string {
  return typeof chave === 'string' && new RegExp(`^[0-9a-f]{${BYTES_CHAVE * 2}}$`).test(chave);
}

/** Id público do aparelho: começo do SHA-256 da chave, para o host reconhecer quem voltou. */
export function idPublicoDeHash(hash: Uint8Array): string {
  return hex(hash.subarray(0, 6));
}

export function idPublicoValido(id: unknown): id is string {
  return typeof id === 'string' && /^[0-9a-f]{12}$/.test(id);
}

/**
 * Lê uma mensagem recebida pela sala de uma conexão com o papel dado.
 * `null` se o texto não for JSON, se o formato estiver errado ou se o papel não puder mandá-la.
 * O tamanho é conferido antes, com `maxBytes`.
 */
export function lerMensagemParaSala(texto: string, papel: Papel): MensagemParaSala | null {
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null;
  const m = valor as Record<string, unknown>;
  const tipo = m.t as MensagemParaSala['t'];
  if (!PERMITIDAS[papel].includes(tipo)) return null;
  switch (tipo) {
    case 'ola-host':
      return m.v === VERSAO_PROTOCOLO &&
        chaveValida(m.chave) &&
        (m.nova === undefined || chaveValida(m.nova))
        ? { t: tipo, v: m.v, chave: m.chave, ...(m.nova === undefined ? {} : { nova: m.nova }) }
        : null;
    case 'ola-convidado':
      return m.v === VERSAO_PROTOCOLO && chaveValida(m.aparelho)
        ? { t: tipo, v: m.v, aparelho: m.aparelho }
        : null;
    case 'para':
      return idPublicoValido(m.aparelho) && 'dados' in m
        ? { t: tipo, aparelho: m.aparelho, dados: m.dados }
        : null;
    case 'desligar':
      return idPublicoValido(m.aparelho) ? { t: tipo, aparelho: m.aparelho } : null;
    case 'fechar':
    case 'sair':
    case 'convite-host':
    case 'cancelar-convite':
      return { t: tipo };
    case 'enviar':
    case 'eco':
      return 'dados' in m ? { t: tipo, dados: m.dados } : null;
    default:
      return null;
  }
}

/** Lê uma mensagem enviada pela sala (no app). `null` se não for uma mensagem conhecida. */
export function lerMensagemDaSala(texto: string): MensagemDaSala | null {
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null;
  const m = valor as Record<string, unknown>;
  switch (m.t) {
    case 'pronto-host':
      return Array.isArray(m.aparelhos) && m.aparelhos.every(idPublicoValido)
        ? { t: m.t, aparelhos: m.aparelhos }
        : null;
    case 'pronto-convidado':
      return idPublicoValido(m.aparelho) && typeof m.host === 'boolean'
        ? { t: m.t, aparelho: m.aparelho, host: m.host }
        : null;
    case 'entrou':
    case 'saiu':
      return idPublicoValido(m.aparelho) ? { t: m.t, aparelho: m.aparelho } : null;
    case 'de':
      return idPublicoValido(m.aparelho) && 'dados' in m
        ? { t: m.t, aparelho: m.aparelho, dados: m.dados }
        : null;
    case 'dados':
    case 'eco':
      return 'dados' in m ? { t: m.t, dados: m.dados } : null;
    case 'convite-host':
      return chaveValida(m.chave) ? { t: m.t, chave: m.chave } : null;
    case 'host':
      return typeof m.conectado === 'boolean' ? { t: m.t, conectado: m.conectado } : null;
    default:
      return null;
  }
}

/** Tamanho em bytes (UTF-8) de um texto. */
export function bytesUtf8(texto: string): number {
  return new TextEncoder().encode(texto).length;
}
