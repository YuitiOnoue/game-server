import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, PlayerColors, Radius, Spacing } from '@/constants/theme';
import { pieceColors } from '@/hooks/use-player-colors';

const MAX_NAME_SIZE = 60;
const MIN_NAME_SIZE = 28;
/** Largura média de uma letra da Fredoka, em relação ao tamanho, com folga para as largas. */
const LETTER_WIDTH = 0.68;

export type TurnEntry = { name: string; color?: string };

type TurnBannerProps = {
  /** Linha pequena de cima, ex.: "Vez de". */
  label: string;
  name: string;
  nameLabel?: string;
  /** Posição da cor do jogador ou do time. */
  slot?: number;
  next?: TurnEntry;
  /** Ordem inteira, a partir de quem tem a vez (RF-03.9). */
  order?: readonly TurnEntry[];
};

/** De quem é a vez, na cor da pessoa ou do time, para ler do outro lado da mesa (T4). */
export function TurnBanner({ label, name, nameLabel, slot, next, order }: TurnBannerProps) {
  const { width, fontScale } = useWindowDimensions();
  const colors = pieceColors(slot);
  // Uma palavra nunca passa da borda, e um nome comprido não toma a tela.
  const available = Math.min(width, MaxContentWidth) - 2 * Spacing.four - 2 * Spacing.three;
  const longestWord = Math.max(1, ...name.split(' ').map((word) => [...word].length));
  const fitting = available / (longestWord * LETTER_WIDTH * fontScale);
  const fontSize = Math.max(
    MIN_NAME_SIZE / fontScale,
    Math.min(name.length > 16 ? 36 : MAX_NAME_SIZE, fitting),
  );

  return (
    <View
      testID="turn-banner"
      style={[styles.banner, { backgroundColor: colors.bg, borderBottomColor: colors.edge }]}>
      <ThemedText style={styles.text}>{label}</ThemedText>
      <ThemedText
        type="title"
        style={[styles.text, { fontSize, lineHeight: fontSize * 1.15 }]}
        accessibilityLabel={nameLabel}>
        {name}
      </ThemedText>
      {next && (
        <View style={styles.next}>
          <PlayerColorMark dot color={next.color} outline={PlayerColors.onFill} />
          <ThemedText style={styles.text}>Próximo: {next.name}</ThemedText>
        </View>
      )}
      {order && (
        <View
          style={styles.order}
          accessibilityLabel={`Ordem: ${order.map((turn) => turn.name).join(', ')}`}>
          {order.map((turn, i) => (
            <View
              key={`${i}-${turn.name}`}
              style={[
                styles.chip,
                { backgroundColor: i === 0 ? PlayerColors.onFill : colors.edge },
              ]}>
              <PlayerColorMark dot color={turn.color} outline={PlayerColors.onFill} />
              <ThemedText
                type="smallBold"
                style={[styles.chipText, { color: i === 0 ? colors.edge : PlayerColors.onFill }]}>
                {i + 1}. {turn.name}
              </ThemedText>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Radius.panel,
    borderBottomWidth: 7,
  },
  text: {
    color: PlayerColors.onFill,
    textAlign: 'center',
    flexShrink: 1,
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  order: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    maxWidth: '100%',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  chipText: { flexShrink: 1 },
});
