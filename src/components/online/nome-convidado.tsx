import { StyleSheet } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { usePlayerPalette } from '@/hooks/use-player-colors';

type Props = { nome: string; slot?: number };

/** Nome de um jogador, com a cor, dentro de uma frase no aparelho do convidado. */
export function NomeConvidado({ nome, slot }: Props) {
  const colorAt = usePlayerPalette();
  return <InlinePlayerName name={nome} color={slot === undefined ? undefined : colorAt(slot)} />;
}

/** RF-14.14: de quem é este aparelho, pequeno, no canto superior direito de toda tela. */
export function DonoDoAparelho({ nome, slot }: Props) {
  return (
    <ThemedText
      type="small"
      themeColor="textSecondary"
      numberOfLines={1}
      style={styles.dono}
      accessibilityRole="header"
      accessibilityLabel={nome}>
      <NomeConvidado nome={nome} slot={slot} />
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  // Encosta no topo e não afasta o conteúdo: é só um indicador.
  dono: {
    textAlign: 'right',
    marginTop: -Spacing.two,
    marginBottom: -Spacing.two,
  },
});
