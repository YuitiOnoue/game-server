import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { RollResult } from '@/components/roll-result';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { getDiceSelection, rollByIdQuery, saveRoll } from '@/db/dice-repository';
import { diceRolls } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { rollDice, sanitizeSelection, selectedDiceCount } from '@/domain/dice';
import { useSessionDice } from '@/hooks/use-session-dice';
import { usePlayerColors } from '@/hooks/use-player-colors';

/** Resultado da jogada atual, com opção de rolar de novo (RF-06.5, RF-06.10). */
export default function RollScreen() {
  const db = useDatabase();
  const { id, rollId } = useLocalSearchParams<{ id: string; rollId: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const roll = useDbQuery(
    () => rollByIdQuery(db, sessionId, Number(rollId)).get(),
    [diceRolls],
    `${id}:${rollId}`,
  );
  const dice = useSessionDice(db, sessionId);
  // Quantas vezes a mesma seleção foi rolada nesta tela, para mostrar que o
  // resultado mudou mesmo quando os valores se repetem.
  const [rollNumber, setRollNumber] = useState(1);

  // A seleção salva na sessão é a que gerou esta jogada: ela não muda enquanto
  // o resultado está aberto (RF-06.9).
  const selection = sanitizeSelection(getDiceSelection(db, sessionId), dice);
  const canReroll = selectedDiceCount(selection) > 0;

  const reroll = () => {
    const newRollId = saveRoll(db, sessionId, rollDice(selection, dice));
    setRollNumber((n) => n + 1);
    router.setParams({ rollId: String(newRollId) });
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {roll ? (
          <View style={styles.result}>
            {rollNumber > 1 && (
              <ThemedText
                type="small"
                themeColor="textSecondary"
                style={styles.rollNumber}
                accessibilityLiveRegion="polite">
                {`${rollNumber}ª rolagem`}
              </ThemedText>
            )}
            <RollResult groups={roll.groups} total={roll.total} colors={colors} />
          </View>
        ) : (
          <ThemedText themeColor="textSecondary">Jogada não encontrada.</ThemedText>
        )}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          icon={ACTION_ICONS.repetir}
          label="Rolar novamente"
          disabled={!canReroll}
          onPress={reroll}
        />
      </ScreenFooter>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
  },
  result: {
    gap: Spacing.two,
  },
  rollNumber: {
    textAlign: 'center',
  },
});
