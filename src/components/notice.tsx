import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type NoticeProps = {
  text: ReactNode;
  /**
   * `info`: aviso em texto cinza e itálico, sem fundo, para nunca parecer botão.
   * `success`: faixa verde para resultados (ex.: "Time 2 venceu").
   */
  tone?: 'info' | 'success';
  accessibilityLabel?: string;
};

/** Aviso ou resultado que não é tocável (RNF-06: botão sempre tem cor, aviso não). */
export function Notice({ text, tone = 'info', accessibilityLabel }: NoticeProps) {
  const theme = useTheme();
  if (tone === 'success') {
    return (
      <View style={[styles.strip, { backgroundColor: theme.successSoft }]}>
        <ThemedText
          type="smallBold"
          accessibilityLabel={accessibilityLabel}
          style={[styles.stripText, { color: theme.onSuccessSoft }]}>
          {text}
        </ThemedText>
      </View>
    );
  }
  return (
    <ThemedText
      type="small"
      themeColor="textSecondary"
      accessibilityLabel={accessibilityLabel}
      style={styles.info}>
      {text}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  strip: {
    borderRadius: Radius.notice,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  stripText: {
    fontSize: 17,
  },
  info: {
    fontStyle: 'italic',
  },
});
