/**
 * Registro de erros (RNF-13): o que sai do aparelho quando algo falha. TypeScript puro, usado
 * pelo app (para montar) e pelo Worker (que refaz a limpeza e o código, sem confiar no envio).
 *
 * Nomes, palavras e outros textos digitados nunca entram: valores entre aspas e parâmetros do
 * banco saem da mensagem, e da pilha ficam só as linhas que apontam para o código do app.
 */

export const ERROR_SOURCES = ['tela', 'geral', 'promessa', 'banco', 'salvar'] as const;
export type ErrorSource = (typeof ERROR_SOURCES)[number];

export type ErrorReport = {
  /** Código curto mostrado na tela, igual para erros iguais do mesmo build ou versão. */
  code: string;
  source: ErrorSource;
  type: string;
  message: string;
  stack: string;
  version: string;
  /** Identificador do mapa no ambiente web de desenvolvimento. */
  build?: string;
  platform: string;
  /** Tela, sem ids nem código de sala. */
  route: string;
  system: string;
  /** Quando aconteceu, em milissegundos. */
  at: number;
};

export type ErrorContext = Omit<ErrorReport, 'code' | 'type' | 'message' | 'stack'>;

/** Tamanho máximo de um envio, em bytes. */
export const MAX_REPORT_BYTES = 16 * 1024;

const MAX = { type: 60, message: 300, stack: 6000, version: 40, platform: 20, route: 80 } as const;
const MAX_SYSTEM = 200;
const MAX_FRAMES = 30;
const MAX_CAUSES = 3;
/** Letras e números sem os que se confundem, como no código da sala. */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 4;
const DEV_BUILD = /^dev-[a-f0-9]{40}$/;

/** Uma linha só, sem caracteres de controle. */
function oneLine(text: string, max: number): string {
  return text
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Do SQL ficam só o comando e a tabela. */
function databaseMessage(message: string): string | null {
  if (!/^Failed (query:|to run the query)/.test(message)) return null;
  const verb = /\b(select|insert|update|delete|begin|commit|rollback|create|alter|drop)\b/i.exec(
    message,
  )?.[1];
  const table = /\b(?:from|into|update|table)\s+["`]?([a-z][a-z0-9_]*)["`]?/i.exec(message)?.[1];
  return ['Falha no banco:', verb?.toLowerCase() ?? 'consulta', table].filter(Boolean).join(' ');
}

/**
 * Tira da primeira aspa à última, porque um texto digitado também pode ter aspas. Com número
 * ímpar de aspas falta fechar uma: sai tudo até o fim. Apóstrofo no meio da palavra (can't) fica.
 */
function hideQuoted(text: string): string {
  const quotes = [...text.matchAll(/["“”`‘]|(?<![a-z])['’]|['’](?![a-z])/gi)].map((m) => m.index);
  if (quotes.length === 0) return text;
  const rest = quotes.length % 2 === 0 ? text.slice(quotes[quotes.length - 1] + 1) : '';
  return `${text.slice(0, quotes[0])}"…"${rest}`;
}

/** Mensagem do erro sem textos que possam ter vindo de quem joga. */
export function cleanMessage(message: string): string {
  const database = databaseMessage(message);
  if (database) return database;
  // Nome da propriedade que o próprio navegador cita: vem do código, não dos dados.
  const kept: string[] = [];
  const marked = message.replace(
    /\((?:reading|setting) '[\w$]{1,60}'\)/g,
    (part) => `\u0001${kept.push(part) - 1}\u0001`,
  );
  const text = hideQuoted(marked)
    .replace(/\b(https?|file|blob):\S+/g, '<endereço>')
    .replace(/\u0001(\d+)\u0001/g, (_, index) => kept[Number(index)] ?? '');
  return oneLine(text, MAX.message);
}

// "at fn (arquivo:1:2)" do Chrome e do Hermes; "fn@arquivo:1:2" do Safari e do Firefox.
const CHROME_FRAME = /^\s*at (?:[\w$.<>[\] ]{1,120} )?\(?[^\s()]{1,300}:\d+(?::\d+)?\)?$/;
const HERMES_FRAME =
  /^\s*at (?:[\w$.<>[\] ]{1,120} )?\((?:address at )?[^\s()]{1,300}(?::\d+:\d+)?\)$/;
// O endereço do site já saiu no aparelho quando o Worker refaz a limpeza: "fn@/arquivo:1:2".
const SAFARI_FRAME = /^[\w$.<>/[\] ]{0,120}@(?:[a-z-]+:\/)?\/[^\s]{1,300}:\d+:\d+$/;

/** Só as linhas da pilha que apontam para código: a mensagem repetida no topo sai. */
export function cleanStack(stack: string): string {
  return stack
    .slice(0, 40_000)
    .split('\n')
    .filter((line) => [CHROME_FRAME, HERMES_FRAME, SAFARI_FRAME].some((frame) => frame.test(line)))
    .slice(0, MAX_FRAMES)
    .map((line) => line.trim().replace(/\bhttps?:\/\/[^/\s]+/, ''))
    .join('\n')
    .slice(0, MAX.stack);
}

/** Tela sem ids nem código de sala: `/sessao/12/dados` vira `/sessao/:id/dados`. */
export function cleanRoute(path: string): string {
  const parts = path.split(/[?#]/)[0].split('/');
  return oneLine(
    parts
      .map((part, index) => {
        if (index === 2 && parts[1] === 's' && part) return ':codigo';
        if (!part || /^[a-z][a-z0-9-]*$/.test(part)) return part;
        return ':id';
      })
      .join('/'),
    MAX.route,
  );
}

/** Código do erro: o mesmo para o mesmo tipo, mensagem, pilha, versão, plataforma e build. */
export function errorCode(
  report: Pick<ErrorReport, 'type' | 'message' | 'stack' | 'version' | 'platform' | 'build'>,
): string {
  const fields = [report.type, report.message, report.stack, report.version, report.platform];
  // Erros já guardados sem build continuam agrupados pelo mesmo código.
  if (report.build) fields.push(report.build);
  const text = fields.join('\n');
  // FNV-1a de 32 bits: só agrupa, não protege nada.
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  hash = (hash ^ (hash >>> 15)) >>> 0;
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[hash % ALPHABET.length];
    hash = Math.floor(hash / ALPHABET.length);
  }
  return `E-${code}`;
}

/** Limpa e corta todos os campos e calcula o código. */
function normalize(raw: Omit<ErrorReport, 'code'>): ErrorReport {
  const report = {
    source: raw.source,
    type: /^[\w$]{1,60}$/.test(raw.type) ? raw.type : 'Error',
    message: raw.message
      .split(' ← ')
      .slice(0, MAX_CAUSES + 1)
      .map(cleanMessage)
      .join(' ← ')
      .slice(0, MAX.message),
    stack: cleanStack(raw.stack),
    version: oneLine(raw.version, MAX.version),
    platform: oneLine(raw.platform, MAX.platform),
    route: cleanRoute(raw.route),
    system: oneLine(raw.system, MAX_SYSTEM),
    at: raw.at,
  };
  const build =
    raw.platform === 'web' && raw.build && DEV_BUILD.test(raw.build) ? raw.build : undefined;
  const normalized = build ? { ...report, build } : report;
  return { code: errorCode(normalized), ...normalized };
}

/** Monta o que será enviado, juntando as causas ("erro ← causa"). */
export function buildErrorReport(error: unknown, context: ErrorContext): ErrorReport {
  const messages: string[] = [];
  let current = error;
  let deepest: Error | null = null;
  for (let i = 0; i <= MAX_CAUSES && current instanceof Error; i++) {
    // Limpa antes de juntar: a mensagem original pode ter o próprio separador.
    messages.push(cleanMessage(current.message).replaceAll('←', ' '));
    deepest = current;
    current = current.cause;
  }
  return normalize({
    ...context,
    type: error instanceof Error ? error.name : 'Error',
    // Um valor lançado que não é Error pode ser qualquer dado do jogo.
    message: messages.length > 0 ? messages.join(' ← ') : 'Valor lançado que não é um erro',
    stack: deepest?.stack ?? '',
  });
}

/** Lê um envio de fora: `null` se não tiver o formato. Refaz a limpeza e o código. */
export function parseErrorReport(value: unknown, now: number): ErrorReport | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const { source, type, message, stack, version, build, platform, route, system, at } = raw;
  if (
    !ERROR_SOURCES.includes(source as ErrorSource) ||
    typeof type !== 'string' ||
    typeof message !== 'string' ||
    typeof stack !== 'string' ||
    typeof version !== 'string' ||
    !/^\d+\.\d+\.\d+(\+\d+)?$/.test(version) ||
    (platform !== 'web' && platform !== 'android' && platform !== 'ios') ||
    (build !== undefined &&
      (platform !== 'web' || typeof build !== 'string' || !DEV_BUILD.test(build))) ||
    typeof route !== 'string' ||
    typeof system !== 'string' ||
    typeof at !== 'number' ||
    !Number.isFinite(at)
  ) {
    return null;
  }
  return normalize({
    source: source as ErrorSource,
    type,
    message,
    stack,
    version,
    build,
    platform,
    route,
    system,
    // Relógio do aparelho errado não joga o erro para o futuro.
    at: Math.min(Math.max(0, Math.trunc(at)), now),
  });
}

/** Avisos do navegador e de extensões que não são erros do app. */
export function isNoise(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    /^ResizeObserver loop/.test(error.message) || /\b[a-z-]+-extension:\/\//.test(error.stack ?? '')
  );
}
