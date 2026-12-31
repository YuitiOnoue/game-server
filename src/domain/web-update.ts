/** Estado independente da interface (RF-15.8). */
export type WebUpdateCheck = 'available' | 'preparing' | 'current' | 'offline' | 'error';

export function createUpdateNoticeState<T extends object>() {
  let pending: T | null = null;
  let reload = false;
  let revision = 0;
  let dismissed = 0;
  return {
    setPending(worker: T | null, reloadPending: boolean) {
      if ((worker && worker !== pending) || (reloadPending && !reload)) revision++;
      pending = worker;
      reload = reloadPending;
    },
    getVisible() {
      return (pending || reload) && revision !== dismissed ? revision : 0;
    },
    dismiss(id: number) {
      if (id === revision) dismissed = id;
    },
  };
}

/** Mensagem da consulta não some quando uma versão anterior continua pronta. */
export function updateCheckMessage(
  status: WebUpdateCheck | 'idle' | 'checking',
  available: boolean,
): string | null {
  switch (status) {
    case 'checking':
      return 'Buscando atualizações…';
    case 'preparing':
      return 'Nova versão encontrada. Preparando a atualização…';
    case 'offline':
      return 'Conecte-se à internet para buscar atualizações.';
    case 'error':
      return 'Não foi possível buscar atualizações. Tente novamente.';
    case 'current':
      return available ? null : 'Você está na versão mais recente.';
    default:
      return available ? null : 'Verifique se existe uma nova versão.';
  }
}

/** Outra aba do app está numa tela que perderia algo ao recarregar. */
export const UPDATE_BLOCKED_MESSAGE =
  'Não foi possível atualizar agora. Feche as outras abas do app ou volte nelas à tela inicial e tente novamente.';

/** Só rotas de consulta, sem formulário nem partida, deixam outra aba atualizar o app. */
export function isSafeHostUpdateRoute(pathname: string): boolean {
  return ['/', '/novidades', '/sessoes', '/arquivadas', '/ajustes'].includes(pathname);
}
