import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { formatAppVersion } from '@/domain/app-version';
import { sessions } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { openSessionCountQuery } from '@/db/sessions-repository';

// Versão do app (RNF-09): no aparelho vem do build nativo; na prévia web, do app.json.
const appVersion = formatAppVersion(
  Application.nativeApplicationVersion ?? Constants.expoConfig?.version,
  Application.nativeBuildVersion,
);

/** Tela inicial (docs/requisitos/geral.md §7.1). */
export default function HomeScreen() {
  const db = useDatabase();
  const data = useDbQuery(() => openSessionCountQuery(db).all(), [sessions]);
  const hasOpenSessions = (data[0]?.total ?? 0) > 0;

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
          <PrimaryButton
            label="Iniciar sessão"
            icon="plus-circle-outline"
            onPress={() => router.push('/sessao/nova')}
          />
          {/* "Retomar sessão" só aparece se houver sessões abertas (§7.1). */}
          {hasOpenSessions && (
            <PrimaryButton
              label="Retomar sessão"
              icon="play-circle-outline"
              variant="secondary"
              onPress={() => router.push('/sessoes')}
            />
          )}
          <PrimaryButton
            label="Sessões arquivadas"
            icon="archive-outline"
            variant="secondary"
            onPress={() => router.push('/arquivadas')}
          />
          <PrimaryButton
            label="Histórico de partidas"
            icon="trophy-outline"
            variant="secondary"
            onPress={() => router.push('/historico')}
          />
          <PrimaryButton
            label="Presets"
            icon="bookmark-multiple-outline"
            variant="secondary"
            onPress={() => router.push('/presets')}
          />
          <PrimaryButton
            label="Dicionário"
            icon="book-open-variant"
            variant="secondary"
            onPress={() => router.push('/dicionario')}
          />
        </ThemedView>

        {appVersion && (
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={[styles.center, styles.version]}>
            {appVersion}
          </ThemedText>
        )}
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
  version: {
    marginTop: Spacing.four,
  },
});
