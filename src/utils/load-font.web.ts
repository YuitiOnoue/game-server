import { FontDisplay, loadAsync } from 'expo-font';

// O Metro aceita `.woff2` como arquivo, mas a lista da regra ainda não o conhece.
/* eslint-disable @typescript-eslint/no-require-imports */
const MEDIUM = require('@/assets/fonts/Fredoka-Medium.woff2');
const SEMIBOLD = require('@/assets/fonts/Fredoka-SemiBold.woff2');
/* eslint-enable @typescript-eslint/no-require-imports */

/**
 * Letra do app na web (RNF-11). A tela não espera por ela: se demorar, o texto aparece na letra do
 * sistema e troca. O `scripts/web-export.mjs` manda o navegador buscá-la junto com a página.
 */
export function loadAppFont() {
  loadAsync([
    {
      fontFamily: 'Fredoka',
      fontDefinitions: [
        {
          path: MEDIUM,
          weight: 500,
          display: FontDisplay.SWAP,
        },
        {
          path: SEMIBOLD,
          weight: 600,
          display: FontDisplay.SWAP,
        },
      ],
    },
    // Sem a letra, o app continua na do sistema.
  ]).catch(() => {});
}
