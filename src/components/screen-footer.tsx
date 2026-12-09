import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Rodapé fixo das telas (guia de interface, `docs/interface.md`): fica abaixo
 * do conteúdo rolável, com a ação principal ao alcance do polegar. Ocupa a
 * mesma largura máxima do conteúdo e deixa espaço para a barra de navegação
 * do sistema (o Android é edge-to-edge).
 */
export function ScreenFooter({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
