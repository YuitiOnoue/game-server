import { Link, useLocalSearchParams } from 'expo-router';
import Constants from 'expo-constants';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { PrimaryButton } from '@/components/primary-button';
import { WebAppNotices } from '@/components/web-app-notices';
import { ACTION_ICONS } from '@/constants/icons';
import {
  isWebUpdateSupported,
  requestWebUpdate,
  useWebUpdateAvailable,
  type WebUpdateCheck,
} from '@/hooks/use-web-app';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { CHANGELOG, DEV_CHANGELOG } from '@/constants/changelog';
import { Radius, ScreenContent, Spacing } from '@/constants/theme';
import { isNewSince, type ChangelogEntry } from '@/domain/changelog';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

const entries: (ChangelogEntry & { commit?: string })[] = DEV_CHANGELOG
  ? [DEV_CHANGELOG, ...CHANGELOG]
  : CHANGELOG;

/**
 * Novidades de cada versão (RNF-10), do CHANGELOG.md. Abre ao tocar na versão no
 * rodapé da tela inicial e sozinha depois de uma atualização; nesse caso `desde`
 * é a versão vista antes, e as versões mais novas ganham o selo "Novo".
 */
export default function WhatsNewScreen() {
  const { desde } = useLocalSearchParams<{ desde?: string }>();
  const theme = useTheme();
  const bottomInset = useBottomInsetPadding();

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        {isWebUpdateSupported() && <UpdateCard />}
        {entries.map(({ version, commit, items }) => {
          const isNew = !commit && isNewSince(version, desde ?? null);
          return (
            <View
              key={version}
              style={[
                styles.card,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: isNew ? theme.accent : 'transparent',
                },
              ]}>
              <View style={styles.header}>
                <ThemedText type="subtitle" style={styles.version}>
                  {commit ? 'Mudanças em DEV' : `v${version}`}
                </ThemedText>
                {isNew && (
                  <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                    <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                      Novo
                    </ThemedText>
                  </View>
                )}
              </View>
              {commit && (
                <>
                  <Link
                    href={`https://github.com/YuitiOnoue/game-server/commit/${commit}`}
                    target="_blank"
                    style={[styles.commitLink, { color: theme.onAccentSoft }]}>
                    {`Commit ${commit.slice(0, 7)} no GitHub`}
                  </Link>
                  <ThemedText>
                    {items.length > 0
                      ? 'Mudanças desde a última versão do histórico.'
                      : 'Todas as novidades deste build estão no histórico abaixo.'}
                  </ThemedText>
                </>
              )}
              {items.map((item) => (
                <View key={item} style={styles.item}>
                  <ThemedText>•</ThemedText>
                  <ThemedText style={styles.itemText}>{item}</ThemedText>
                </View>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </ThemedView>
  );
}

const CHECK_MESSAGES: Record<WebUpdateCheck, string> = {
  available: 'Nova versão disponível.',
  preparing: 'Nova versão encontrada. Preparando a atualização…',
  current: 'Você está na versão mais recente.',
  offline: 'Conecte-se à internet para buscar atualizações.',
  error: 'Não foi possível buscar atualizações. Tente novamente.',
};

function UpdateCard() {
  const available = useWebUpdateAvailable();
  const [status, setStatus] = useState<WebUpdateCheck | 'idle' | 'checking'>('idle');

  async function search() {
    setStatus('checking');
    setStatus(await requestWebUpdate());
  }

  return (
    <Card>
      <ThemedText type="subtitle">
        {DEV_CHANGELOG
          ? `Build DEV · ${DEV_CHANGELOG.commit.slice(0, 7)}`
          : `Versão em uso: ${Constants.expoConfig?.version ?? '—'}`}
      </ThemedText>
      {!available && (
        <ThemedText accessibilityLiveRegion="polite">
          {status === 'idle'
            ? 'Verifique se existe uma nova versão.'
            : status === 'checking'
              ? 'Buscando atualizações…'
              : CHECK_MESSAGES[status]}
        </ThemedText>
      )}
      <PrimaryButton
        label="Buscar atualizações"
        icon={ACTION_ICONS.atualizar}
        variant="secondary"
        disabled={status === 'checking'}
        onPress={() => void search()}
      />
      {available && <WebAppNotices updatesOnly />}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 2,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  version: {
    flex: 1,
  },
  commitLink: {
    fontSize: 16,
    lineHeight: 24,
    alignSelf: 'flex-start',
    textDecorationLine: 'underline',
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  item: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  itemText: {
    flex: 1,
  },
});
