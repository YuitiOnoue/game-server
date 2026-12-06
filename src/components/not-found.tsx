import { Stack } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

/** Tela de item que não existe mais (ex.: aberto por um link antigo ou já excluído). */
export function NotFound({ message, title }: { message: string; title?: string }) {
  return (
    <ThemedView style={styles.center}>
      {title !== undefined && <Stack.Screen options={{ title }} />}
      <ThemedText themeColor="textSecondary">{message}</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
});
