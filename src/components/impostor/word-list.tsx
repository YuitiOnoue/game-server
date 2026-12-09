import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlayerChips } from '@/components/player-chips';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { categoryLabel } from '@/domain/dictionary';
import { isCorrectGuess, type ImpostorGame } from '@/domain/impostor';
import { useTheme } from '@/hooks/use-theme';

/**
 * IMP-01.12: "Ver palavras possíveis" na rodada. Mostra a todos as palavras da
 * categoria, sem destacar a sorteada.
 */
export function PossibleWords({ game }: { game: ImpostorGame }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const list = game.wordList;
  if (!list) return null;
  return (
    <>
      <PrimaryButton
        label={open ? 'Esconder palavras possíveis' : 'Ver palavras possíveis'}
        variant="secondary"
        icon="format-list-bulleted"
        onPress={() => setOpen((v) => !v)}
      />
      {open && (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">
            Palavras possíveis ({categoryLabel(list.category)}, {list.words.length})
          </ThemedText>
          <PlayerChips names={list.words} />
        </View>
      )}
    </>
  );
}

/**
 * IMP-01.12: o palpite do impostor é escolhido na lista e o app confere.
 * `onAnswer` recebe se acertou.
 */
export function GuessFromList({
  game,
  onAnswer,
}: {
  game: ImpostorGame;
  onAnswer: (correct: boolean) => void;
}) {
  const [choice, setChoice] = useState<string | null>(null);
  if (!game.wordList) return null;
  return (
    <>
      <SegmentedControl
        options={game.wordList.words.map((w) => ({ value: w, label: w }))}
        value={choice ?? undefined}
        onChange={setChoice}
        accessibilityLabel="Palpite"
        wrap
      />
      <PrimaryButton
        icon={ACTION_ICONS.confirmar}
        label="Confirmar palpite"
        disabled={choice == null}
        onPress={() => choice != null && onAnswer(isCorrectGuess(game, choice))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
