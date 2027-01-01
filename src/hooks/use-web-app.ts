import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { isAppOpenInOtherTab } from '@/db/single-tab';
import { hasTemporaryDatabase, releaseOldVersion } from '@/db/temporary-mode';
import { createUpdateNoticeState, type WebUpdateCheck } from '@/domain/web-update';
import type { BrowserInfo } from '@/domain/web-install';
import { holdUpdateProtection, withUpdatePermission } from '@/utils/web-update-protection';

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
const notices = createUpdateNoticeState<ServiceWorker>();
let applyBlocked = false;
let applying = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function setWaiting(worker: ServiceWorker | null) {
  waiting = worker;
  notices.setPending(worker, reloadPending);
  emit();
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
  if (!waiting || applying || checking) return;
  applying = true;
  applyBlocked = false;
  emit();
  void withUpdatePermission(async () => {
    const worker = waiting;
    if (!worker) return;
    updateRequested = true;
    await releaseOldVersion();
    // Mantenha a trava até a troca de controlador ou até o limite de segurança.
    await new Promise<void>((resolve, reject) => {
      const container = navigator.serviceWorker;
      const finish = () => {
        clearTimeout(timer);
        container.removeEventListener('controllerchange', finish);
        resolve();
      };
      const timer = setTimeout(() => {
        container.removeEventListener('controllerchange', finish);
        reject(new Error('A ativação da atualização não foi confirmada.'));
      }, 10_000);
      container.addEventListener('controllerchange', finish);
      worker.postMessage('atualizar');
    });
  })
    .then((allowed) => {
      applyBlocked = !allowed;
    })
    .catch(() => {
      updateRequested = false;
      applyBlocked = true;
    })
    .finally(() => {
      applying = false;
      emit();
    });
}

/** RF-15.8: telas com jogo, edição ou dados não confirmados impedem ativar outra aba. */
export function useWebUpdateProtection(protectedScreen: boolean) {
  useEffect(() => {
    if (!protectedScreen || !isWebUpdateSupported()) return;
    return holdUpdateProtection();
  }, [protectedScreen]);
}

export function useWebUpdateBlocked(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => applyBlocked,
    () => false,
  );
}

/** Buscando, preparando ou aplicando uma versão: o botão Atualizar espera (RF-15.8). */
export function useWebUpdateBusy(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => applying || checkStatus === 'checking' || checkStatus === 'preparing',
    () => false,
  );
}

export function isWebUpdateSupported(): boolean {
  return Platform.OS === 'web' && !__DEV__;
}

async function findWebUpdate(): Promise<WebUpdateCheck> {
  if (!isWebUpdateSupported() || !('serviceWorker' in navigator)) return 'error';
  if (!navigator.onLine) return 'offline';
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return 'error';
    await registration.update();
    if (registration.waiting && navigator.serviceWorker.controller) {
      setWaiting(registration.waiting);
    }
    const installing = registration.installing;
    if (installing) {
      setCheckStatus('preparing');
      await waitForInstallation(installing);
    }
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
  emit();
}

export function useWebUpdateCheckStatus() {
  return useSyncExternalStore(
    subscribe,
    () => checkStatus,
    () => 'idle' as const,
  );
}

/** RF-15.8: a consulta manual e a automática compartilham a mesma operação. */
export function requestWebUpdate(): Promise<WebUpdateCheck> {
  if (!checking) {
    setCheckStatus('checking');
    checking = findWebUpdate().then((status) => {
      checking = null;
      setCheckStatus(status);
      return status;
    });
  }
  return checking;
}

/** Consulta automática, inclusive no fluxo de incompatibilidade do convidado (RF-14.18). */
export function checkWebUpdate() {
  void requestWebUpdate();
}

/** Identidade da atualização pronta, até o aviso ser fechado ou expirar. */
export function useWebUpdateNotice(): number {
  return useSyncExternalStore(subscribe, notices.getVisible, () => 0);
}

export function dismissWebUpdateNotice(id: number) {
  notices.dismiss(id);
  emit();
}

/** Recarregar agora apagaria um texto que a pessoa está digitando? */
function isTyping(): boolean {
  if (typeof document === 'undefined') return false;
  return [...document.querySelectorAll<HTMLInputElement>('input, textarea')].some(
    (field) => field.value !== '' || field === document.activeElement,
  );
}

const typingListeners = new Set<() => void>();

function subscribeTyping(listener: () => void) {
  if (typeof document === 'undefined') return () => {};
  typingListeners.add(listener);
  document.addEventListener('input', listener);
  document.addEventListener('focusin', listener);
  document.addEventListener('focusout', listener);
  return () => {
    typingListeners.delete(listener);
    document.removeEventListener('input', listener);
    document.removeEventListener('focusin', listener);
    document.removeEventListener('focusout', listener);
  };
}

export function useWebUpdateTyping(): boolean {
  // Ao enviar com Enter, o campo sai da tela sem disparar evento: confere depois de cada mudança.
  useEffect(() => typingListeners.forEach((listener) => listener()));
  return useSyncExternalStore(subscribeTyping, isTyping, () => false);
}

/**
 * RF-14.18: troca automática apenas por incompatibilidade de versão no convidado e sem o app
 * aberto em outra aba, que recarregaria junto. Atualizações opcionais exigem ação da pessoa.
 * `screen` muda a cada tela e faz tentar de novo. Devolve se há uma versão pronta.
 */
export function useGuestWebUpdate(idle: boolean, screen: unknown): boolean {
  const available = useWebUpdateAvailable() && !hasTemporaryDatabase();
  const status = useWebUpdateCheckStatus();
  useEffect(() => {
    if (!available || !idle || status === 'checking' || status === 'preparing' || isTyping())
      return;
    let cancelled = false;
    void isAppOpenInOtherTab().then((open) => {
      if (!open && !cancelled && !isTyping()) applyWebUpdate();
    });
    return () => {
      cancelled = true;
    };
  }, [available, idle, screen, status]);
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
