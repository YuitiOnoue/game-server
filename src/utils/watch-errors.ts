import type { ErrorSource } from '@/domain/error-report';

type NativeGlobals = {
  ErrorUtils?: {
    getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
    setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
  };
  HermesInternal?: {
    enablePromiseRejectionTracker?: (options: {
      allRejections: boolean;
      onUnhandled: (id: number, reason: unknown) => void;
    }) => void;
  };
};

/** Avisa de todo erro que nenhuma tela tratou (RNF-13). */
export function watchErrors(report: (error: unknown, source: ErrorSource) => void): void {
  const { ErrorUtils, HermesInternal } = globalThis as NativeGlobals;
  if (ErrorUtils) {
    const previous = ErrorUtils.getGlobalHandler();
    ErrorUtils.setGlobalHandler((error, isFatal) => {
      // Guarda antes: num erro fatal o app fecha em seguida e o envio fica para a próxima abertura.
      report(error, 'geral');
      previous(error, isFatal);
    });
  }
  // No desenvolvimento, o React Native já usa este aviso para mostrar o erro na tela.
  if (!__DEV__) {
    HermesInternal?.enablePromiseRejectionTracker?.({
      allRejections: true,
      onUnhandled: (_id, reason) => report(reason, 'promessa'),
    });
  }
}
