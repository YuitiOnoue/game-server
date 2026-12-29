import type { ErroGuardado, FeedbackGuardado, ListaDeErros, ListaDeFeedback } from './erros';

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
  const { code, type, message, version, build, platform, route, source, system, stack } = erro;
  const mapa = build ?? version;
  return `<details id="${escapar(code)}">
<summary><b>${escapar(code)}</b> ${escapar(type)}: ${escapar(message)}
<small>${erro.vezes}× · última ${data.format(erro.ultima)} · v${escapar(version)} · ${escapar(platform)}${build ? ` · DEV ${escapar(build.slice(4, 11))}` : ''}</small></summary>
<p>Tela: ${escapar(route)} · Origem: ${escapar(source)} · Primeira vez: ${data.format(erro.primeira)}<br>${escapar(system)}</p>
<pre${platform === 'web' ? ` data-mapa="${escapar(mapa)}"` : ''}>${escapar(stack) || '(sem pilha)'}</pre>
<form method="post" action="/api/erros/apagar"><button name="codigo" value="${escapar(code)}">Apagar</button></form>
</details>`;
}

/** As duas listas têm a mesma moldura e um link para a outra. `titulo` e `corpo` já são HTML. */
function pagina(titulo: string, corpo: string, script = ''): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${titulo} · Auxiliar de Jogos</title>
<style>
:root{color-scheme:light dark}
body{font:16px/1.5 system-ui,sans-serif;max-width:900px;margin:auto;padding:16px}
details{border-top:1px solid #8886;padding:12px 0}
summary{cursor:pointer;overflow-wrap:anywhere}
small{display:block;opacity:.7}
article{border-top:1px solid #8886;padding:12px 0;overflow-wrap:anywhere}
.texto{white-space:pre-wrap}
pre{overflow:auto;padding:12px;background:#8882;border-radius:8px}
button{font:inherit;padding:8px 16px}
</style>
${script}</head><body>
<nav><a href="/api/erros">Erros</a> · <a href="/api/feedback">Feedback</a></nav>
<h1>${titulo}</h1>
${corpo}
</body></html>`;
}

function avisoDeDescarte(quantos: number, oQue: string): string {
  return quantos > 0
    ? `<p><b>${quantos} envios de ${oQue} descartados hoje pelo limite diário.</b></p>`
    : '';
}

/** Lista privada dos erros (RNF-13). O único script traduz a pilha (public/pilha-original.js). */
export function paginaDeErros({ erros, descartadosHoje }: ListaDeErros): string {
  return pagina(
    'Erros',
    `${avisoDeDescarte(descartadosHoje, 'erros novos')}
${erros.length > 0 ? erros.map(item).join('\n') : '<p>Nenhum erro registrado.</p>'}`,
    '<script type="module" src="/pilha-original.js"></script>',
  );
}

function itemDeFeedback(feedback: FeedbackGuardado): string {
  const { id, quando, text, contact, version, platform, system } = feedback;
  return `<article>
<p class="texto">${escapar(text)}</p>
<p>Contato: ${escapar(contact) || '(não informado)'}
<small>${data.format(quando)} · v${escapar(version)} · ${escapar(platform)} · ${escapar(system)}</small></p>
<form method="post" action="/api/feedback/apagar"><button name="codigo" value="${id}">Apagar</button></form>
</article>`;
}

/** Lista privada do feedback (RF-20), do mais novo para o mais antigo. */
export function paginaDeFeedback({ feedbacks, descartadosHoje }: ListaDeFeedback): string {
  return pagina(
    'Feedback',
    `${avisoDeDescarte(descartadosHoje, 'feedback')}
${feedbacks.length > 0 ? feedbacks.map(itemDeFeedback).join('\n') : '<p>Nenhum feedback recebido.</p>'}`,
  );
}
