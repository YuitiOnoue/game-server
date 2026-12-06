import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Nome de um campo ou grupo de opções dentro de um card (RNF-06). */
export function FieldLabel({ children }: { children: string }) {
  return (
    <ThemedText type="smallBold" themeColor="textSecondary" style={styles.label}>
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
