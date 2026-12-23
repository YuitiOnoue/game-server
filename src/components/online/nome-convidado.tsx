import { StyleSheet } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { usePlayerPalette } from '@/hooks/use-player-colors';

/** Nome do jogador no aparelho do convidado, em destaque ou (`inline`) dentro de uma frase. */
export function NomeConvidado({
  nome,
  slot,
  inline = false,
}: {
  nome: string;
  slot?: number;
  inline?: boolean;
}) {
  const colorAt = usePlayerPalette();
  const marked = (
    <InlinePlayerName name={nome} color={slot === undefined ? undefined : colorAt(slot)} />
  );
  if (inline) return marked;
  return (
    <ThemedText
      type="title"
      style={styles.center}
      accessibilityRole="header"
      accessibilityLabel={nome}>
      {marked}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
});
