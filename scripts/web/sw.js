/* Service worker da versão web (RF-15.5, RF-15.8). Modelo: `npm run web:export` troca
 * __VERSAO__ e __ARQUIVOS__ pela versão do build e pela lista de arquivos do export. */
const VERSION = '__VERSAO__';
const FILES = /* __ARQUIVOS__ */ [];
const PREFIX = 'auxiliar-jogos-';
const CACHE = PREFIX + VERSION;

// Instalação: guarda todos os arquivos do app de uma vez (cache: 'reload' ignora o cache HTTP,
// para não misturar arquivos de versões diferentes). A versão nova fica esperando até a pessoa
// tocar em Atualizar (RF-15.8).
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))),
  );
});

// Ativação: apaga os arquivos das versões anteriores.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)),
        ),
      ),
  );
});

// O app pede a troca de versão quando a pessoa toca em Atualizar.
self.addEventListener('message', (event) => {
  if (event.data === 'atualizar') self.skipWaiting();
});

// Offline (RF-15.5): tudo vem do cache da versão; o que não está nele vai para a rede.
// Toda navegação (qualquer rota do app de página única) abre o index.html guardado, que traz
// os cabeçalhos COOP/COEP que o banco precisa. Os arquivos têm o hash no nome, então a busca
// ignora parâmetros como ?platform=web.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // As rotas do Worker (ex.: a lista de erros, RNF-13) não são telas do app.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  const key = request.mode === 'navigate' ? '/' : request;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key, { ignoreSearch: true }))
      .then((cached) => cached ?? fetch(request)),
  );
});
