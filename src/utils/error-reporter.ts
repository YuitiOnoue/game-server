import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { aoVoltar } from './ao-voltar';
import { errorStorage } from './error-storage';
import { watchErrors } from './watch-errors';
import { enderecoSala } from '@/constants/online';
import {
  buildErrorReport,
  isNoise,
  type ErrorReport,
  type ErrorSource,
} from '@/domain/error-report';

/**
 * Registro de erros (RNF-13): guarda o erro no aparelho e envia quando houver internet. Nunca
 * lança: falhar ao registrar um erro não pode virar outro erro.
 */

const QUEUE = 'erros-fila-v1';
const DISABLED = 'erros-desligado';
const MAX_QUEUE = 20;

/** Cada erro vai uma vez por abertura do app: um erro em laço não vira uma enxurrada. */
const seen = new Set<string>();
const listeners = new Set<() => void>();
let queue: ErrorReport[] | null = null;
let enabled: boolean | null = null;
let sending = false;
let route = '/';

function readQueue(): ErrorReport[] {
  if (queue) return queue;
  try {
    const saved: unknown = JSON.parse(errorStorage.read(QUEUE) ?? '[]');
    queue = Array.isArray(saved) ? saved : [];
  } catch {
    queue = [];
  }
  return queue;
}

function saveQueue(next: ErrorReport[]): void {
  queue = next;
  try {
    errorStorage.write(QUEUE, JSON.stringify(next));
  } catch {
    // Sem armazenamento, a fila vale até fechar o app.
  }
}

export function isErrorReportingEnabled(): boolean {
  if (enabled === null) {
    try {
      enabled = errorStorage.read(DISABLED) !== '1';
    } catch {
      enabled = true;
    }
  }
  return enabled;
}

export function setErrorReportingEnabled(on: boolean): void {
  enabled = on;
  try {
    errorStorage.write(DISABLED, on ? '0' : '1');
  } catch {
    // Vale até fechar o app.
  }
  // Desligar vale também para o que ainda não saiu do aparelho.
  if (!on) saveQueue([]);
  for (const listener of listeners) listener();
}

export function subscribeErrorReporting(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Tela atual, que vai junto com o erro sem ids nem código de sala. */
export function setErrorRoute(pathname: string): void {
  route = pathname;
}

function describe(error: unknown, source: ErrorSource): ErrorReport {
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
  const build = Application.nativeBuildVersion;
  return buildErrorReport(error, {
    source,
    version: build ? `${version}+${build}` : version,
    platform: Platform.OS,
    route,
    system: Platform.OS === 'web' ? navigator.userAgent : `${Platform.OS} ${Platform.Version}`,
    at: Date.now(),
  });
}

/** Código do erro para mostrar na tela, sem enviar nada. */
export function errorCodeOf(error: unknown): string {
  return describe(error, 'tela').code;
}

/** Guarda e envia o erro, se o envio estiver ligado. Devolve o código para mostrar na tela. */
export function reportError(error: unknown, source: ErrorSource): string {
  const report = describe(error, source);
  if (__DEV__ || !isErrorReportingEnabled() || isNoise(error) || seen.has(report.code)) {
    return report.code;
  }
  seen.add(report.code);
  saveQueue([...readQueue(), report].slice(-MAX_QUEUE));
  void sendPending();
  return report.code;
}

/** Envia o que está guardado; o que falhar por falta de rede ou de vaga fica para depois. */
async function sendPending(): Promise<void> {
  if (sending || (Platform.OS === 'web' && !navigator.onLine)) return;
  sending = true;
  try {
    while (isErrorReportingEnabled()) {
      const report = readQueue()[0];
      if (!report) return;
      const response = await fetch(`${enderecoSala()}/api/erros`, {
        method: 'POST',
        body: JSON.stringify(report),
      });
      if (response.status === 429 || response.status >= 500) return;
      // Aceito, ou recusado de vez (formato que o servidor não conhece).
      saveQueue(readQueue().filter((item) => item !== report));
    }
  } catch {
    // Sem rede: tenta de novo ao voltar para o app, no próximo erro ou na próxima abertura.
  } finally {
    sending = false;
  }
}

/** Liga o registro ao abrir o app. */
export function startErrorReporting(): void {
  if (Platform.OS === 'web' && typeof window === 'undefined') return;
  watchErrors(reportError);
  aoVoltar(() => void sendPending());
  void sendPending();
}
