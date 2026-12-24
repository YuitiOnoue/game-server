/**
 * Lista de erros (RNF-13): troca, na pilha, a posição no código publicado pelo arquivo e a linha
 * originais. Usa os mapas de cada versão, em `/mapas/` (scripts/lib/web-maps.mjs).
 */
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Números de um trecho do source map (VLQ em base 64). */
function lerNumeros(texto) {
  const numeros = [];
  let valor = 0;
  let deslocamento = 0;
  for (const letra of texto) {
    const digito = BASE64.indexOf(letra);
    valor += (digito & 31) * 2 ** deslocamento;
    if (digito & 32) {
      deslocamento += 5;
      continue;
    }
    numeros.push(valor % 2 ? -(valor - 1) / 2 : valor / 2);
    valor = 0;
    deslocamento = 0;
  }
  return numeros;
}

/** Linha original (a partir de 1) de uma posição do módulo, ou `null` se o mapa não a cobre. */
function linhaOriginal(mapeamento, linha, coluna) {
  let origem = 0;
  let achada = null;
  const linhas = mapeamento.split(';');
  for (let i = 0; i <= linha && i < linhas.length; i++) {
    let gerada = 0;
    for (const trecho of linhas[i].split(',')) {
      if (!trecho) continue;
      const [avanco, , saltoDeLinha] = lerNumeros(trecho);
      gerada += avanco;
      if (i === linha && gerada > coluna) return achada;
      if (saltoDeLinha !== undefined) origem += saltoDeLinha;
      if (i === linha) achada = saltoDeLinha === undefined ? null : origem + 1;
    }
  }
  return achada;
}

/** Pilha com `src/arquivo.tsx:linha` no lugar de cada posição que o mapa conhece. */
export function traduzirPilha(pilha, arquivos) {
  return pilha.replace(
    /[^\s()@]*\/([\w.[\]()+-]+\.js):(\d+):(\d+)/g,
    (original, arquivo, linha, coluna) => {
      const modulos = Object.hasOwn(arquivos, arquivo) ? arquivos[arquivo] : [];
      // A pilha conta a partir de 1; o mapa, de 0.
      const alvo = Number(linha) - 1;
      const modulo = modulos.findLast(([inicio]) => inicio <= alvo);
      if (!modulo) return original;
      const [inicio, fonte, mapeamento] = modulo;
      const achada = linhaOriginal(mapeamento, alvo - inicio, Number(coluna) - 1);
      return achada === null ? original : `${fonte}:${achada}`;
    },
  );
}

async function traduzirPagina() {
  const mapas = new Map();
  const mapaDa = (versao) => {
    if (!mapas.has(versao)) {
      mapas.set(
        versao,
        fetch(`/mapas/${versao}.json`)
          // Versão sem mapa: o Worker responde com o index.html, que não é JSON.
          .then((resposta) => resposta.json())
          .catch(() => null),
      );
    }
    return mapas.get(versao);
  };
  for (const item of document.querySelectorAll('details')) {
    const pilha = item.querySelector('pre[data-versao]');
    if (!pilha) continue;
    item.addEventListener(
      'toggle',
      async () => {
        const mapa = await mapaDa(pilha.dataset.versao);
        if (mapa) pilha.textContent = traduzirPilha(pilha.textContent, mapa);
      },
      { once: true },
    );
  }
}

if (typeof document !== 'undefined') traduzirPagina();
