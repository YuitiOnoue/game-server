// RF-15.8: Web Locks já são utilizados para coordenar abas e o banco (RF-15.12).
const LOCK = 'auxiliar-de-jogos:ativar-atualizacao';

export function holdUpdateProtection(): () => void {
  if (typeof navigator === 'undefined' || !navigator.locks) return () => {};
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  void navigator.locks.request(LOCK, { mode: 'shared' }, () => held).catch(() => {});
  return release;
}

/** Uma atualização explícita só é ativada quando nenhuma aba protege uma atividade. */
export async function withUpdatePermission(action: () => Promise<void>): Promise<boolean> {
  if (!navigator.locks) {
    // Navegador sem Web Locks: preserva o fluxo explícito anterior.
    await action();
    return true;
  }
  return navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => {
    if (!lock) return false;
    await action();
    return true;
  });
}
