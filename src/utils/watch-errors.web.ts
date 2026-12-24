import type { ErrorSource } from '@/domain/error-report';

/** Avisa de todo erro que nenhuma tela tratou (RNF-13). */
export function watchErrors(report: (error: unknown, source: ErrorSource) => void): void {
  // O export estático também roda no Node, sem janela.
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (event) => {
    // Sem `error`: arquivo que não carregou ou script de outro endereço, sem nada para investigar.
    if (event.error) report(event.error, 'geral');
  });
  window.addEventListener('unhandledrejection', (event) => report(event.reason, 'promessa'));
}
