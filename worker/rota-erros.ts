import { MAX_REPORT_BYTES, parseErrorReport } from '../src/domain/error-report';
import { parseFeedback } from '../src/domain/feedback';
import type { RegistroErros } from './erros';
import { paginaDeErros, paginaDeFeedback } from './pagina-erros';

export type EnvErros = {
  ERROS: DurableObjectNamespace<RegistroErros>;
  /** Senha das duas listas (segredo do Worker). Sem ela, ou curta demais, elas não abrem. */
  CHAVE_ERROS?: string;
  /** Limites por endereço e do total (podem faltar no desenvolvimento local). */
  LIMITE_ERROS?: RateLimit;
  LIMITE_ERROS_TOTAL?: RateLimit;
  SEM_LIMITE?: string;
};

const TAMANHO_MINIMO_CHAVE = 16;

const CABECALHOS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function resposta(corpo: string | null, status: number, extra: HeadersInit = {}): Response {
  return new Response(corpo, { status, headers: { ...CABECALHOS, ...extra } });
}

function enderecoDe(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? 'local';
}

async function dentroDoLimite(request: Request, env: EnvErros): Promise<boolean> {
  if (env.SEM_LIMITE === '1') return true;
  const endereco = enderecoDe(request);
  // O do endereço vem primeiro: quem já passou do próprio limite não gasta o de todos.
  if (env.LIMITE_ERROS && !(await env.LIMITE_ERROS.limit({ key: endereco })).success) return false;
  if (request.method !== 'POST' || !env.LIMITE_ERROS_TOTAL) return true;
  return (await env.LIMITE_ERROS_TOTAL.limit({ key: 'todos' })).success;
}

/** Lê o corpo até o limite, sem confiar no Content-Length. */
async function lerCorpo(request: Request): Promise<string | null> {
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_REPORT_BYTES) return null;
  if (!request.body) return null;
  const partes = new TextDecoder();
  let texto = '';
  let total = 0;
  for await (const parte of request.body as ReadableStream<Uint8Array>) {
    total += parte.byteLength;
    if (total > MAX_REPORT_BYTES) return null;
    texto += partes.decode(parte, { stream: true });
  }
  return texto + partes.decode();
}

async function receber(request: Request, env: EnvErros, caixa: Caixa): Promise<Response> {
  // O app instalado não manda Origin; outro site não pode usar a página de alguém para enviar.
  const origem = request.headers.get('Origin');
  if (origem !== null && origem !== new URL(request.url).origin) return resposta('Recusado', 403);
  const corpo = await lerCorpo(request);
  if (corpo === null) return resposta('Grande demais', 413);
  let valor: unknown;
  try {
    valor = JSON.parse(corpo);
  } catch {
    return resposta('Formato inválido', 400);
  }
  const endereco = env.SEM_LIMITE === '1' ? null : enderecoDe(request);
  return caixa.guardar(valor, registro(env), endereco);
}

function registro(env: EnvErros) {
  return env.ERROS.get(env.ERROS.idFromName('erros'));
}

type Registro = ReturnType<typeof registro>;

/** O que o app envia e o Yuiti lê numa lista com senha. As duas caixas têm as mesmas proteções. */
type Caixa = {
  /** `endereco` é `null` nos testes locais, sem limite por rede. */
  guardar: (valor: unknown, registro: Registro, endereco: string | null) => Promise<Response>;
  pagina: (registro: Registro) => Promise<string>;
  apagar: (registro: Registro, codigo: string) => Promise<void>;
};

const CAIXAS: Record<string, Caixa> = {
  /** Registro de erros (RNF-13). */
  '/api/erros': {
    guardar: async (valor, registro) => {
      const relato = parseErrorReport(valor, Date.now());
      if (!relato) return resposta('Formato inválido', 400);
      await registro.guardar(relato);
      // A mesma resposta quando o limite do dia descarta: quem ataca não descobre o limite.
      return resposta(null, 204);
    },
    pagina: async (registro) => paginaDeErros(await registro.listar()),
    apagar: async (registro, codigo) => registro.apagar(codigo),
  },
  /** Feedback (RF-20). */
  '/api/feedback': {
    guardar: async (valor, registro, endereco) => {
      const feedback = parseFeedback(valor);
      if (!feedback) return resposta('Formato inválido', 400);
      // Aqui o descarte aparece: a pessoa não pode achar que a mensagem chegou.
      const guardado = await registro.guardarFeedback(feedback, endereco);
      return guardado ? resposta(null, 204) : resposta('Tente de novo amanhã.', 429);
    },
    pagina: async (registro) => paginaDeFeedback(await registro.listarFeedback()),
    apagar: async (registro, codigo) => registro.apagarFeedback(codigo),
  },
};

async function resumo(texto: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
}

/** Senha do navegador (HTTP Basic); o nome de usuário não importa. */
async function autorizado(request: Request, chave: string): Promise<boolean> {
  const [tipo, valor] = (request.headers.get('Authorization') ?? '').split(' ');
  if (tipo !== 'Basic' || !valor) return false;
  let senha: string;
  try {
    const bytes = Uint8Array.from(atob(valor), (c) => c.charCodeAt(0));
    const texto = new TextDecoder().decode(bytes);
    senha = texto.slice(texto.indexOf(':') + 1);
  } catch {
    return false;
  }
  // Compara os resumos em tempo constante.
  return crypto.subtle.timingSafeEqual(await resumo(senha), await resumo(chave));
}

/** Rotas dos erros (RNF-13) e do feedback (RF-20); `null` se o endereço for outro. */
export async function atenderRecebidos(
  request: Request,
  env: EnvErros,
  pathname: string,
): Promise<Response | null> {
  const apagando = pathname.endsWith('/apagar');
  const lista = apagando ? pathname.slice(0, -'/apagar'.length) : pathname;
  const caixa = Object.hasOwn(CAIXAS, lista) ? CAIXAS[lista] : null;
  if (!caixa) return null;
  if (!(await dentroDoLimite(request, env))) return resposta('Espere um minuto.', 429);
  if (!apagando && request.method === 'POST') return receber(request, env, caixa);

  const chave = env.CHAVE_ERROS ?? '';
  if (chave.length < TAMANHO_MINIMO_CHAVE) return resposta('Não encontrado', 404);
  if (!(await autorizado(request, chave))) {
    return resposta('Senha necessária', 401, {
      'WWW-Authenticate': 'Basic realm="Auxiliar de Jogos", charset="UTF-8"',
    });
  }

  if (apagando) {
    if (request.method !== 'POST') return resposta('Use POST', 405);
    // O navegador guarda a senha: outro site não pode apagar pela página aberta.
    if (request.headers.get('Sec-Fetch-Site') !== 'same-origin') return resposta('Recusado', 403);
    const codigo = (await request.formData()).get('codigo');
    if (typeof codigo !== 'string') return resposta('Formato inválido', 400);
    await caixa.apagar(registro(env), codigo);
    return resposta(null, 303, { Location: lista });
  }

  if (request.method !== 'GET') return resposta('Use GET', 405);
  return resposta(await caixa.pagina(registro(env)), 200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
  });
}
