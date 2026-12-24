/**
 * Worker da versão web (RF-15.1), da sala do modo online (RF-14) e do que o app envia:
 * erros (RNF-13) e feedback (RF-20).
 *
 * Os arquivos da versão web são servidos direto pela Cloudflare; só as rotas `/api/*` passam por
 * aqui (`run_worker_first` no wrangler.jsonc):
 * - `GET /api/sala` responde 204 (no ar);
 * - `POST /api/sala` abre uma sala e devolve o código e a chave secreta do host (RF-14.2, RF-14.13);
 * - `GET /api/sala/<código>` com WebSocket conecta o host ou um convidado à sala;
 * - `POST /api/erros` recebe um erro do app; `GET /api/erros` mostra a lista, com senha;
 * - `POST /api/feedback` e `GET /api/feedback`: o mesmo, para o feedback (RF-20).
 */
import {
  BYTES_CHAVE,
  TAMANHO_CODIGO,
  chaveDeBytes,
  codigoDeBytes,
  normalizarCodigo,
} from '../src/domain/online/protocolo';

import { atenderRecebidos, type EnvErros } from './rota-erros';

export { RegistroErros } from './erros';
export { Sala } from './sala';

type Env = EnvErros & {
  SALA: DurableObjectNamespace;
  /** Limite de pedidos por endereço (pode faltar no desenvolvimento local). */
  LIMITE?: RateLimit;
  /** "1" desliga o limite nos testes locais (`wrangler dev --var SEM_LIMITE:1`). */
  SEM_LIMITE?: string;
};

/** Tentativas de código novo antes de desistir (colisão é rara: 32^5 códigos). */
const TENTATIVAS_CODIGO = 5;

// Sem cookies nem login: qualquer origem pode abrir sala, e o app instalado não tem origem.
const CABECALHOS = {
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function resposta(corpo: string | null, status: number, extra: HeadersInit = {}): Response {
  return new Response(corpo, { status, headers: { ...CABECALHOS, ...extra } });
}

function aleatorio(tamanho: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(tamanho));
}

async function abrirSala(env: Env): Promise<Response> {
  const chaveHost = chaveDeBytes(aleatorio(BYTES_CHAVE));
  for (let i = 0; i < TENTATIVAS_CODIGO; i++) {
    const codigo = codigoDeBytes(aleatorio(TAMANHO_CODIGO));
    const sala = env.SALA.get(env.SALA.idFromName(codigo));
    const criada = await sala.fetch('https://sala/criar', { method: 'POST', body: chaveHost });
    if (criada.status === 201) {
      return resposta(JSON.stringify({ codigo, chaveHost }), 201, {
        'Content-Type': 'application/json',
      });
    }
  }
  return resposta('Não foi possível abrir a sala', 503);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const recebidos = await atenderRecebidos(request, env, pathname);
    if (recebidos) return recebidos;
    if (!pathname.startsWith('/api/sala')) return resposta('Não encontrado', 404);

    // Muitas tentativas do mesmo endereço (ex.: adivinhar códigos): espera um pouco.
    const endereco = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (
      env.LIMITE &&
      env.SEM_LIMITE !== '1' &&
      !(await env.LIMITE.limit({ key: endereco })).success
    ) {
      return resposta('Muitas tentativas. Espere um minuto.', 429);
    }

    if (pathname === '/api/sala') {
      if (request.method === 'POST') return abrirSala(env);
      // GET responde vazio: serve para saber se a sala está no ar (testes locais).
      return request.method === 'GET' ? resposta(null, 204) : resposta('Use POST', 405);
    }
    const partes = pathname.split('/');
    const codigo = partes.length === 4 ? normalizarCodigo(partes[3]) : null;
    if (!codigo) return resposta('Não encontrado', 404);
    if (request.headers.get('Upgrade') !== 'websocket') return resposta('Esperava WebSocket', 426);
    return env.SALA.get(env.SALA.idFromName(codigo)).fetch(request);
  },
} satisfies ExportedHandler<Env>;
