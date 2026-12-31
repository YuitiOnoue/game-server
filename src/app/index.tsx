import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router, usePathname } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase, useTemporaryDatabase } from '@/components/database-provider';
import { HeaderIconButton } from '@/components/header-icon-button';
import { HomePieces } from '@/components/home-pieces';
import { ListRow } from '@/components/list-row';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebAppNotices } from '@/components/web-app-notices';
import { WebUpdateBanner } from '@/components/web-update-banner';
import { applyWebUpdate } from '@/hooks/use-web-app';
import { CHANGELOG } from '@/constants/changelog';
import { ACTION_ICONS } from '@/constants/icons';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { formatAppVersion } from '@/domain/app-version';
import { whatsNewOnLaunch } from '@/domain/changelog';
import { sessions } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { openSessionCountQuery } from '@/db/sessions-repository';
import {
  getSetting,
  hasAnySession,
  setSetting,
  WHATS_NEW_SEEN_VERSION,
} from '@/db/settings-repository';

const FOOTNOTES = [
  'amigos não inclusos',
  'amigos vendidos separadamente',
  'mesa também não inclusa',
  'necessário ter amigos. estamos trabalhando nisso',
  'não nos responsabilizamos por amizades desfeitas',
  'a organização é por nossa conta. o caos é por sua conta',
  'diversão sujeita à disponibilidade dos participantes',
  'pode conter traços de competitividade',
  'não elimina a necessidade de ler as regras',
  'resultados podem variar de acordo com o caráter dos jogadores',
  'não acompanha manual de convivência',
  'compatível com amizades de todas as durações',
  'o app é gratuito. a terapia depois, não',
];

// RNF-06: um sorteio por carregamento, mesmo se a tela for remontada.
const launchNote = FOOTNOTES[Math.floor(Math.random() * FOOTNOTES.length)];
const subscribeOnce = () => () => {};

// Versão do app (RNF-09): no aparelho vem do build nativo; na prévia web, do app.json.
const rawVersion = Application.nativeApplicationVersion ?? Constants.expoConfig?.version;
const appVersion = formatAppVersion(rawVersion, Application.nativeBuildVersion);

/** Tela inicial (docs/requisitos/geral.md §8). */
export default function HomeScreen() {
  // O HTML estático e a primeira renderização web precisam coincidir.
  const footnote = useSyncExternalStore(
    subscribeOnce,
    () => launchNote,
    () => FOOTNOTES[0],
  );
  const db = useDatabase();
  const temporary = useTemporaryDatabase();
  const pathname = usePathname();
  const data = useDbQuery(() => openSessionCountQuery(db).all(), [sessions]);
  const hasOpenSessions = (data[0]?.total ?? 0) > 0;

  // Novidades (RNF-10): abre sozinha uma vez depois de cada atualização.
  useEffect(() => {
    if (!rawVersion) return;
    const seen = getSetting(db, WHATS_NEW_SEEN_VERSION);
    const decision = whatsNewOnLaunch(CHANGELOG, rawVersion, seen, hasAnySession(db));
    if (decision.save) setSetting(db, WHATS_NEW_SEEN_VERSION, rawVersion);
    if (decision.open) {
      router.push({
        pathname: '/novidades',
        params: decision.since ? { desde: decision.since } : {},
      });
    }
  }, [db]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <HeaderIconButton
            icon={ACTION_ICONS.configurar}
            accessibilityLabel="Ajustes"
            onPress={() => router.push('/ajustes')}
          />
        </View>
        <View style={styles.scroll}>
          {/* Rola em tela baixa: o título nunca fica cortado nem atrás dos botões. */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}>
            <ThemedView style={styles.hero}>
              <HomePieces />
              <ThemedText type="title" style={styles.title}>
                Auxiliar de Jogos
              </ThemedText>
              <ThemedView style={styles.intro}>
                <ThemedText themeColor="textSecondary" style={styles.center}>
                  Times, dados, roleta e jogos pra sua mesa*
                </ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.footnote}>
                  *{footnote}
                </ThemedText>
              </ThemedView>
            </ThemedView>

            {/* Versão web: versão nova e aviso do iPhone (RF-15.7, RF-15.8). */}
            <WebAppNotices />

            <ThemedView style={styles.actions}>
              <PrimaryButton
                label="Nova sessão"
                icon="plus-circle-outline"
                onPress={() => router.push('/sessao/nova')}
              />
              {/* "Retomar sessão" só aparece se houver sessões abertas (§8). */}
              {hasOpenSessions && (
                <PrimaryButton
                  label="Retomar sessão"
                  icon="play-circle-outline"
                  variant="secondary"
                  onPress={() => router.push('/sessoes')}
                />
              )}
              <ListRow
                title="Sessões arquivadas"
                icon="archive-outline"
                variant="plain"
                onPress={() => router.push('/arquivadas')}
              />
            </ThemedView>

            {/* Tocar na versão abre as Novidades (RNF-10). */}
            {appVersion && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Novidades da versão ${appVersion}`}
                hitSlop={Spacing.three}
                onPress={() => router.push('/novidades')}
                style={({ pressed }) => [styles.version, pressed && styles.pressed]}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                  {appVersion}
                </ThemedText>
                <ThemedText type="smallBold" themeColor="onAccentSoft" style={styles.center}>
                  Novidades
                </ThemedText>
              </Pressable>
            )}
          </ScrollView>
          {pathname === '/' && (
            <WebUpdateBanner
              onUpdate={() => (temporary ? router.push('/novidades') : applyWebUpdate())}
            />
          )}
        </View>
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
  },
  header: {
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  hero: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    alignItems: 'center',
    gap: Spacing.three,
  },
  intro: {
    gap: Spacing.one,
  },
  footnote: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
  },
  center: {
    textAlign: 'center',
  },
  title: {
    textAlign: 'center',
    fontSize: 36,
    lineHeight: 44,
  },
  actions: {
    gap: Spacing.four,
  },
  version: {
    marginTop: 'auto',
    paddingTop: Spacing.five,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
