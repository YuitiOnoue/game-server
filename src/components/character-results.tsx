import { StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { Notice } from '@/components/notice';
import { InlinePlayerName } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { groupCharacterResults, type CharacterResult } from '@/domain/characters';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/** Personagem de cada jogador, por time quando foi sorteado por time (RF-16.6). */
export function CharacterResults({
  listName,
  results,
  colors,
}: {
  listName: string;
  results: readonly CharacterResult[];
  colors: PlayerColorMap;
}) {
  const theme = useTheme();
  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement }]}
      accessibilityLabel="Personagens sorteados">
      <FieldLabel>{`Sorteio: ${listName}`}</FieldLabel>
      {groupCharacterResults(results).map((group, index) => (
        <View key={index} style={styles.group}>
          {group.title && <ThemedText type="smallBold">{group.title}</ThemedText>}
          {group.rows.map((row) => (
            <ThemedText
              key={row.playerId}
              style={styles.resultRow}
              accessibilityLabel={`${row.name}: ${row.character}${row.repeated ? ', repetido' : ''}`}>
              <InlinePlayerName name={row.name} color={colors[row.playerId]} />:{' '}
              <ThemedText type="smallBold" style={styles.character}>
                {row.character}
              </ThemedText>
              {row.repeated ? ' (repetido)' : ''}
            </ThemedText>
          ))}
        </View>
      ))}
      {results.some((r) => r.repeated) && (
        <Notice text="Alguns personagens se repetiram. Faltaram opções livres para os jogadores marcados." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Radius.field,
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.one,
  },
  resultRow: {
    fontSize: 20,
  },
  character: {
    fontSize: 20,
  },
});
