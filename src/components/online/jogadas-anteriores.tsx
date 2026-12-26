import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** Jogadas de dados antes da última, para comparar quem tirou o quê (RF-06.15). */
export function JogadasAnteriores({
  jogadas,
}: {
  jogadas: readonly { id: number; quem: string | null; texto: string }[];
}) {
  if (jogadas.length === 0) return null;
  return (
    <View style={styles.lista}>
      <ThemedText type="smallBold">Jogadas anteriores</ThemedText>
      {jogadas.map(({ id, quem, texto }) => (
        <ThemedText key={id}>
          {quem !== null && <ThemedText type="smallBold">{quem}: </ThemedText>}
          {texto}
        </ThemedText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: {
    gap: Spacing.one,
  },
});
