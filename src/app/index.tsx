import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

/** Tela inicial (docs/requisitos.md §7.1). */
export default function HomeScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.hero}>
          <ThemedText type="title" style={styles.center}>
            Auxiliar de Jogos
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Times, dados e mais para a sua mesa.
          </ThemedText>
        </ThemedView>

        <ThemedView style={styles.actions}>
          <PrimaryButton label="Iniciar sessão" onPress={() => router.push('/sessao/nova')} />
          <PrimaryButton
            label="Retomar sessão"
            variant="secondary"
            onPress={() => router.push('/sessoes')}
          />
          <PrimaryButton
            label="Sessões arquivadas"
            variant="secondary"
            onPress={() => router.push('/arquivadas')}
          />
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    gap: Spacing.three,
  },
});
