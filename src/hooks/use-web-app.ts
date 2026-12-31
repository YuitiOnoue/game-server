import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { isAppOpenInOtherTab } from '@/db/single-tab';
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
let checking: Promise<WebUpdateCheck> | null = null;
let checkStatus: WebUpdateCheck | 'idle' | 'checking' = 'idle';
let notifiedWorker: ServiceWorker | null = null;
let notifiedReload = false;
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
    if (worker.state === 'redundant' && waiting === worker) setWaiting(null);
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
        if (document.visibilityState === 'visible') checkWebUpdate();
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

/** RF-15.8: a consulta manual e a automática compartilham a mesma operação. */
export type WebUpdateCheck = 'available' | 'preparing' | 'current' | 'offline' | 'error';

export function isWebUpdateSupported(): boolean {
  return Platform.OS === 'web' && !__DEV__;
}

async function findWebUpdate(): Promise<WebUpdateCheck> {
  if (waiting || reloadPending) return 'available';
  if (!isWebUpdateSupported() || !('serviceWorker' in navigator)) return 'error';
  if (!navigator.onLine) return 'offline';
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return 'error';
    await registration.update();
    if (registration.waiting && navigator.serviceWorker.controller) {
      setWaiting(registration.waiting);
    }
    if (waiting || reloadPending) return 'available';
    const installing = registration.installing;
    if (!installing) return 'current';
    setCheckStatus('preparing');
    await waitForInstallation(installing);
    if (waiting || reloadPending) return 'available';
    return 'current';
  } catch {
    return navigator.onLine ? 'error' : 'offline';
  }
}

function waitForInstallation(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (!['installed', 'activated', 'redundant'].includes(worker.state)) return;
      worker.removeEventListener('statechange', check);
      if (worker.state === 'redundant') reject(new Error('Instalação da versão interrompida.'));
      else {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker);
        resolve();
      }
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

function setCheckStatus(status: typeof checkStatus) {
  checkStatus = status;
  listeners.forEach((listener) => listener());
}

export function useWebUpdateCheckStatus() {
  return useSyncExternalStore(
    subscribe,
    () => checkStatus,
    () => 'idle' as const,
  );
}

export function requestWebUpdate(): Promise<WebUpdateCheck> {
  if (!checking) {
    setCheckStatus('checking');
    checking = findWebUpdate()
      .then((status) => {
        setCheckStatus(status);
        return status;
      })
      .finally(() => {
        checking = null;
      });
  }
  return checking;
}

/** Consulta automática, inclusive no fluxo de incompatibilidade do convidado (RF-14.18). */
export function checkWebUpdate() {
  void requestWebUpdate();
}

/** Um aviso transitório por atualização pronta, sem descartar a ação persistente. */
export function claimWebUpdateNotice(): boolean {
  if (waiting && waiting !== notifiedWorker) {
    notifiedWorker = waiting;
    return true;
  }
  if (reloadPending && !notifiedReload) {
    notifiedReload = true;
    return true;
  }
  return false;
}

/** Recarregar agora apagaria um texto que a pessoa está digitando? */
function isTyping(): boolean {
  return [...document.querySelectorAll<HTMLInputElement>('input, textarea')].some(
    (field) => field.value !== '' || field === document.activeElement,
  );
}

/**
 * RF-14.18: troca automática apenas por incompatibilidade de versão no convidado e sem o app
 * aberto em outra aba, que recarregaria junto. Atualizações opcionais exigem ação da pessoa.
 * `screen` muda a cada tela e faz tentar de novo. Devolve se há uma versão pronta.
 */
export function useGuestWebUpdate(idle: boolean, screen: unknown): boolean {
  const available = useWebUpdateAvailable() && !hasTemporaryDatabase();
  useEffect(() => {
    if (!available || !idle || isTyping()) return;
    let cancelled = false;
    void isAppOpenInOtherTab().then((open) => {
      if (!open && !cancelled && !isTyping()) applyWebUpdate();
    });
    return () => {
      cancelled = true;
    };
  }, [available, idle, screen]);
  return available;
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
