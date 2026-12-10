import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { Platform } from 'react-native';

function NativeKeepAwake() {
  useKeepAwake('sessao-ativa');
  return null;
}

type WakeLockSentinel = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & {
  wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> };
};

/**
 * Na versão web (RF-15.6) usa a Screen Wake Lock API, quando o navegador tem. O navegador
 * solta o pedido quando a aba fica escondida, então ele é refeito ao voltar. Se o navegador
 * recusar (bateria fraca, aba sem foco), nada quebra: a tela só pode apagar.
 */
function WebKeepAwake() {
  useEffect(() => {
    const wakeLock = (navigator as WakeLockNavigator).wakeLock;
    if (!wakeLock) return;
    let sentinel: WakeLockSentinel | undefined;
    let active = true;
    const request = () => {
      if (document.visibilityState !== 'visible') return;
      wakeLock
        .request('screen')
        .then((s) => {
          if (!active) return void s.release().catch(() => {});
          void sentinel?.release().catch(() => {});
          sentinel = s;
        })
        .catch(() => {});
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', request);
      void sentinel?.release().catch(() => {});
    };
  }, []);
  return null;
}

/**
 * Mantém a tela ligada enquanto estiver montado (RNF-07). Fica no menu da sessão,
 * que continua montado por baixo das outras telas da sessão.
 */
export function KeepAwake() {
  return Platform.OS === 'web' ? <WebKeepAwake /> : <NativeKeepAwake />;
}
