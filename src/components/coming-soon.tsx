import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

/** Placeholder para telas da Fase 1 ainda não implementadas. */
export function ComingSoon({ requirement }: { requirement: string }) {
  return (
    <ThemedView style={styles.container}>
      <ThemedText type="subtitle">Em construção</ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.text}>
        Esta tela faz parte da Fase 1 ({requirement}).
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  text: {
    textAlign: 'center',
  },
});
