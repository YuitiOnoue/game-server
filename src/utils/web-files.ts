/**
 * Baixar e escolher arquivos na versão web (RF-15.9), sem biblioteca: só o que o navegador
 * oferece. Não pede permissão nenhuma ao aparelho.
 */

/** Baixa um texto como arquivo, com o nome dado. */
export function downloadTextFile(fileName: string, text: string, type = 'application/json') {
  downloadFile(fileName, new Blob([text], { type }));
}

/** Baixa um arquivo já pronto, com o nome dado. */
export function downloadFile(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Dá tempo ao navegador de começar o download antes de soltar o arquivo da memória.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Abre a escolha de arquivo do navegador e devolve o texto do arquivo escolhido, ou `null`
 * se a pessoa cancelar. Arquivo maior que `maxBytes` é recusado sem ser lido.
 */
export function pickTextFile(accept: string, maxBytes: number): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    const finish = () => input.remove();
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      finish();
      if (!file) return resolve(null);
      if (file.size > maxBytes) return reject(new Error('arquivo grande demais'));
      file.text().then(resolve, reject);
    });
    input.addEventListener('cancel', () => {
      finish();
      resolve(null);
    });
    document.body.appendChild(input);
    input.click();
  });
}
