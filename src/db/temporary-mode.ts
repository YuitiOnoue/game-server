/** Mesmo nome em `scripts/web/sw.js`, que consulta a trava ao trocar de versão. */
const LOCK_NAME = 'auxiliar-de-jogos:aba-temporaria';

let temporary = false;
let releaseLock: (() => void) | null = null;
let lockReleased: Promise<void> = Promise.resolve();

/**
 * Protege a aba desde o início da abertura do banco temporário (RF-15.13). Enquanto ela segura a
 * trava, uma atualização feita em outra aba mantém os arquivos da versão que está aberta aqui, para
 * todas as telas continuarem abrindo (RF-15.8).
 */
export function setTemporaryDatabase(open: boolean) {
  temporary = open;
  if (open) holdOldVersion();
  else void releaseOldVersion();
}

export function hasTemporaryDatabase(): boolean {
  return temporary;
}

function holdOldVersion() {
  if (releaseLock || typeof navigator === 'undefined' || !navigator.locks) return;
  const released = new Promise<void>((resolve) => (releaseLock = resolve));
  // Compartilhada: mais de uma aba pode estar em modo temporário. Sem a trava, o app só perde a
  // proteção dos arquivos.
  lockReleased = navigator.locks
    .request(LOCK_NAME, { mode: 'shared' }, () => released)
    .catch(() => {});
}

/** A aba vai recarregar na versão nova e não precisa mais dos arquivos da atual. */
export function releaseOldVersion(): Promise<void> {
  releaseLock?.();
  releaseLock = null;
  return lockReleased;
}
