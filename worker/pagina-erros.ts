import type { ErroGuardado, ListaDeErros } from './erros';

/** Texto de fora dentro do HTML: nada vira marcação. */
export function escapar(texto: string): string {
  return texto.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

const data = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

function item(erro: ErroGuardado): string {
  const { code, type, message, version, platform, route, source, system, stack } = erro;
  return `<details id="${escapar(code)}">
<summary><b>${escapar(code)}</b> ${escapar(type)}: ${escapar(message)}
<small>${erro.vezes}× · última ${data.format(erro.ultima)} · v${escapar(version)} · ${escapar(platform)}</small></summary>
<p>Tela: ${escapar(route)} · Origem: ${escapar(source)} · Primeira vez: ${data.format(erro.primeira)}<br>${escapar(system)}</p>
<pre${platform === 'web' ? ` data-versao="${escapar(version)}"` : ''}>${escapar(stack) || '(sem pilha)'}</pre>
<form method="post" action="/api/erros/apagar"><button name="codigo" value="${escapar(code)}">Apagar</button></form>
</details>`;
}

/** Lista privada dos erros (RNF-13). O único script traduz a pilha (public/pilha-original.js). */
export function paginaDeErros({ erros, descartadosHoje }: ListaDeErros): string {
  const aviso =
    descartadosHoje > 0
      ? `<p><b>${descartadosHoje} envios de erros novos descartados hoje pelo limite diário.</b></p>`
      : '';
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Erros · Auxiliar de Jogos</title>
<style>
:root{color-scheme:light dark}
body{font:16px/1.5 system-ui,sans-serif;max-width:900px;margin:auto;padding:16px}
details{border-top:1px solid #8886;padding:12px 0}
summary{cursor:pointer;overflow-wrap:anywhere}
small{display:block;opacity:.7}
pre{overflow:auto;padding:12px;background:#8882;border-radius:8px}
button{font:inherit;padding:8px 16px}
</style>
<script type="module" src="/pilha-original.js"></script></head><body>
<h1>Erros</h1>
${aviso}
${erros.length > 0 ? erros.map(item).join('\n') : '<p>Nenhum erro registrado.</p>'}
</body></html>`;
}
