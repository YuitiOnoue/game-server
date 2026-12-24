import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ScreenFooter } from '@/components/screen-footer';
import { ScreenContent, Spacing } from '@/constants/theme';
import { useShortScreen } from '@/hooks/use-short-screen';

/**
 * Tela de um segredo no passa e repassa (IMP-02.2, QSE-03.1, RF-07.3): de quem é a vez, o cartão em
 * `children` e o deslizar no rodapé fixo. Com o celular deitado, o nome fica ao lado do cartão.
 */
export function SecretScreen({
  who,
  confirming = false,
  footer,
  children,
}: {
  /** De quem é a vez; `compact` pede o nome menor, para caber com o cartão. */
  who: (compact: boolean) => ReactNode;
  /** Ainda na entrega, sem o cartão: em pé, sobra espaço para o nome grande. */
  confirming?: boolean;
  footer: ReactNode;
  children: ReactNode;
}) {
  const { short, low } = useShortScreen();
  const compact = low || (short && !confirming);
  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          compact && styles.compact,
          low && styles.sideBySide,
        ]}>
        <View style={[styles.player, compact && styles.playerCompact, low && styles.side]}>
          {who(compact)}
        </View>
        <View style={[styles.secret, low && styles.secretSide]}>{children}</View>
      </ScrollView>
      <ScreenFooter>{footer}</ScreenFooter>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  compact: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  sideBySide: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  player: {
    maxWidth: '100%',
    alignItems: 'center',
    gap: Spacing.four,
  },
  playerCompact: {
    gap: Spacing.one,
  },
  side: {
    flex: 2,
  },
  secret: {
    width: '100%',
  },
  secretSide: {
    width: 'auto',
    flex: 3,
  },
});
