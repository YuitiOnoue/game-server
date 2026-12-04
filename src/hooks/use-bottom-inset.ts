import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';

/**
 * Espaço no fim de listas e telas roláveis para o conteúdo não ficar atrás da
 * barra de navegação do sistema.
 *
 * O Android é edge-to-edge: o app desenha por baixo da barra inferior (botões
 * ou gestos), então o último item precisa de folga igual à altura dela.
 */
export function useBottomInsetPadding() {
  const insets = useSafeAreaInsets();
  return { paddingBottom: Spacing.four + insets.bottom };
}
