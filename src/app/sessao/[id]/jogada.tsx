import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { RollResult } from '@/components/roll-result';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { rollByIdQuery } from '@/db/dice-repository';
import { diceRolls } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useTheme } from '@/hooks/use-theme';

/** Resultado da jogada atual (RF-06.5, RF-06.10). */
export default function RollScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id, rollId } = useLocalSearchParams<{ id: string; rollId: string }>();
  const roll = useDbQuery(
    () => rollByIdQuery(db, Number(id), Number(rollId)).get(),
    [diceRolls],
    `${id}:${rollId}`,
  );

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {roll ? (
          <RollResult groups={roll.groups} total={roll.total} />
        ) : (
          <ThemedText themeColor="textSecondary">Jogada não encontrada.</ThemedText>
        )}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <PrimaryButton label="Voltar" onPress={() => router.back()} />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
