/**
 * Uma aba por vez na versão web (RF-15.12).
 *
 * Na web o banco fica em arquivos do navegador (OPFS) que só uma aba consegue abrir por vez.
 * A aba que usa o banco segura uma trava do navegador (Web Locks) enquanto estiver aberta; outra
 * aba do app pede a vez por um canal entre abas (BroadcastChannel). A aba que perde a vez
 * recarrega em modo pausado, o que solta os arquivos e a trava.
 *
 * No app instalado (sem Web Locks) tudo aqui vira "pode usar", como antes.
 */

import { hasTemporaryDatabase } from './temporary-mode';

const LOCK_NAME = 'auxiliar-de-jogos:banco';
const CHANNEL_NAME = 'auxiliar-de-jogos:abas';
const PAUSED_KEY = 'auxiliar-de-jogos:aba-pausada';
const RELEASE_MESSAGE = 'usar-aqui';

type LockManagerLike = {
  request: (
    name: string,
    options: { ifAvailable?: boolean; signal?: AbortSignal },
    callback: (lock: unknown) => Promise<void> | void,
  ) => Promise<void>;
  query?: () => Promise<{ held?: { name?: string }[] }>;
};

function lockManager(): LockManagerLike | null {
  const nav = (globalThis as { navigator?: { locks?: LockManagerLike } }).navigator;
  return nav?.locks ?? null;
}

let releaseChannel: BroadcastChannel | null = null;

/** Enquanto esta aba usa o banco, atende ao pedido de outra aba: pausa e recarrega. */
function listenForReleaseRequests() {
  if (releaseChannel || typeof BroadcastChannel === 'undefined') return;
  releaseChannel = new BroadcastChannel(CHANNEL_NAME);
  releaseChannel.onmessage = (event: MessageEvent) => {
    // Recarregar esta aba apagaria os dados que só existem na memória (RF-15.13).
    if (event.data !== RELEASE_MESSAGE || hasTemporaryDatabase()) return;
    try {
      sessionStorage.setItem(PAUSED_KEY, '1');
    } catch {
      // Sem sessionStorage a aba só recarrega e mostra "aberto em outra aba".
    }
    location.reload();
  };
}

/**
 * Tenta pegar a vez desta aba. Com `waitMs`, espera esse tempo pela trava (ex.: a página
 * anterior ainda saindo ao recarregar); sem ele, espera até a outra aba soltar.
 * Resolve `true` quando esta aba pode abrir o banco.
 */
export function claimTab(waitMs?: number): Promise<boolean> {
  const locks = lockManager();
  if (!locks || holding) return Promise.resolve(true);
  // Chamadas repetidas (ex.: efeito rodando duas vezes) esperam o mesmo pedido.
  pendingClaim ??= requestLock(locks, waitMs).then(
    (claimed) => {
      pendingClaim = null;
      holding = claimed;
      return claimed;
    },
    (error: unknown) => {
      pendingClaim = null;
      throw error;
    },
  );
  return pendingClaim;
}

let holding = false;
let pendingClaim: Promise<boolean> | null = null;

function requestLock(locks: LockManagerLike, waitMs: number | undefined): Promise<boolean> {
  return new Promise<boolean>((resolve, reject) => {
    const controller = waitMs === undefined ? null : new AbortController();
    const timer = controller ? setTimeout(() => controller.abort(), waitMs) : null;
    locks
      .request(LOCK_NAME, controller ? { signal: controller.signal } : {}, () => {
        if (timer) clearTimeout(timer);
        listenForReleaseRequests();
        resolve(true);
        // Segura a trava até a página fechar ou recarregar.
        return new Promise<void>(() => {});
      })
      .catch((error: unknown) => {
        if (timer) clearTimeout(timer);
        if (error instanceof Error && error.name === 'AbortError') resolve(false);
        else reject(error);
      });
  });
}

/**
 * Outra aba está usando o app? Sem como saber, responde que sim, para quem pergunta não recarregar
 * a outra aba à toa.
 */
export async function isAppOpenInOtherTab(): Promise<boolean> {
  if (holding) return false;
  try {
    const { held = [] } = await lockManager()!.query!();
    return held.some((lock) => lock.name === LOCK_NAME);
  } catch {
    return true;
  }
}

/** Pede à aba que está com o app que solte o banco ("Usar aqui"). */
export function askOtherTabToRelease() {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.postMessage(RELEASE_MESSAGE);
  channel.close();
}

/** Esta aba perdeu a vez para outra e recarregou pausada. */
export function isPausedTab(): boolean {
  if (!lockManager()) return false;
  try {
    return sessionStorage.getItem(PAUSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearPausedTab() {
  try {
    sessionStorage.removeItem(PAUSED_KEY);
  } catch {
    // Nada a limpar.
  }
}

/**
 * Repete `open` por alguns segundos: logo depois de outra aba soltar a vez, o navegador pode
 * ainda não ter liberado os arquivos do banco.
 */
export async function retryWhileFileBusy<T>(
  open: () => Promise<T>,
  { attempts = 10, delayMs = 500 } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await open();
    } catch (error) {
      if (attempt >= attempts || !lockManager()) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
