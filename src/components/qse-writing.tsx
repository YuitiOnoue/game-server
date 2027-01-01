import { StyleSheet, View } from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Textos da escrita (QSE-02.2), iguais no passa e repassa e no aparelho do convidado. */
export const qseFieldLabel = (target?: string) =>
  target === undefined ? 'Qual personagem você escolhe?' : `Quem ${target} vai ser?`;
export const QSE_FIELD_PLACEHOLDER = 'Pessoa real ou personagem';
export const QSE_FIELD_HELP = 'Escolha alguém que todo mundo conheça.';

/** QSE-02.3: personagens já escolhidos, para quem escreve não repetir. */
export function QseWrittenList({
  rows,
}: {
  /** `character` é `null` para o personagem que esta pessoa não pode ver. */
  rows: readonly { id: number; name: string; color?: string; character: string | null }[];
}) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      <ThemedText type="smallBold">Já escolhidos</ThemedText>
      {rows.every((r) => r.character === null) && (
        <ThemedText type="small" themeColor="textSecondary">
          Os personagens dos outros aparecem aqui quando forem salvos.
        </ThemedText>
      )}
      {rows.map(({ id, name, color, character }) => (
        <View
          key={id}
          style={[styles.row, { borderBottomColor: theme.border }]}
          accessibilityLabel={`${name}: ${character ?? 'escondido'}`}>
          <PlayerColorMark color={color} />
          <ThemedText style={styles.name}>{name}</ThemedText>
          <ThemedText
            type="smallBold"
            themeColor={character === null ? 'textSecondary' : undefined}
            style={styles.character}>
            {character ?? '???'}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    alignSelf: 'stretch',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: {
    flexShrink: 1,
  },
  character: {
    flex: 1,
    textAlign: 'right',
  },
});
