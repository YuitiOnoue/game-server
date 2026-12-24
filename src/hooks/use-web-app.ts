import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { hasTemporaryDatabase, releaseOldVersion } from '@/db/temporary-mode';
import type { BrowserInfo } from '@/domain/web-install';

/**
 * Versão web instalável e offline (RF-15.4, RF-15.5, RF-15.8). O service worker (`/sw.js`)
 * só existe na versão exportada (`npm run web:export`), então o registro fica fora da prévia
 * de desenvolvimento e do app instalado.
 */

let waiting: ServiceWorker | null = null;
let reloadPending = false;
let updateRequested = false;
const listeners = new Set<() => void>();

function setWaiting(worker: ServiceWorker | null) {
  waiting = worker;
  listeners.forEach((listener) => listener());
}

function watch(worker: ServiceWorker | null) {
  if (!worker) return;
  const check = () => {
    // Só é "versão nova" se já havia uma versão controlando a página (não na primeira visita).
    if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker);
  };
  check();
  worker.addEventListener('statechange', check);
}

/** Registra o service worker. Chamado uma vez, no layout raiz. */
export function registerWebApp() {
  if (Platform.OS !== 'web' || __DEV__ || !('serviceWorker' in navigator)) return;
  const container = navigator.serviceWorker;
  // Quando a versão nova assume (Atualizar, nesta ou em outra aba), todas as abas recarregam
  // juntas, exceto a aba que perderia dados em memória (RF-15.13).
  const hadController = Boolean(container.controller);
  let reloading = false;
  container.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    if (hasTemporaryDatabase() && !updateRequested) {
      reloadPending = true;
      setWaiting(null);
      return;
    }
    reloading = true;
    window.location.reload();
  });
  container
    .register('/sw.js')
    .then((registration) => {
      watch(registration.waiting);
      registration.addEventListener('updatefound', () => watch(registration.installing));
      // Com o app instalado, a página pode ficar dias aberta: procura versão nova ao voltar a ela.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {});
      });
    })
    .catch(() => {
      // Sem service worker (ex.: navegador que recusa), a página só não abre sem internet.
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Há uma versão nova baixada, esperando a pessoa tocar em Atualizar (RF-15.8)? */
export function useWebUpdateAvailable(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => waiting !== null || reloadPending,
    () => false,
  );
}

/** Troca para a versão nova; as abas recarregam no `controllerchange`. */
export function applyWebUpdate() {
  if (reloadPending) {
    window.location.reload();
    return;
  }
  if (waiting) {
    const worker = waiting;
    updateRequested = true;
    void releaseOldVersion().then(() => worker.postMessage('atualizar'));
  }
}

/** O que o aviso do iPhone precisa saber do navegador (RF-15.7); `null` fora da web. */
export function readBrowserInfo(): BrowserInfo | null {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return null;
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone:
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  };
}
