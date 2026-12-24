import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ScreenFooter } from '@/components/screen-footer';
import { ScreenContent, Spacing } from '@/constants/theme';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';

/** Fase do Impostor (guia de interface, T4 e T5): conteúdo rolável e as ações no rodapé fixo. */
export function PhaseLayout({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const bottomInset = useBottomInsetPadding();
  return (
    <>
      <ScrollView contentContainerStyle={[styles.content, !footer && bottomInset]}>
        {children}
      </ScrollView>
      {footer && <ScreenFooter>{footer}</ScreenFooter>}
    </>
  );
}

/** Duas respostas da mesma pergunta, lado a lado no rodapé. */
export function FooterRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
