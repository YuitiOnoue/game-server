import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { CheckboxRow } from '@/components/checkbox-row';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebAppNotices } from '@/components/web-app-notices';
import { CHANGELOG } from '@/constants/changelog';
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
import type { ThemePreference } from '@/domain/theme-preference';
import { useThemePreference } from '@/hooks/use-color-scheme';
import { useErrorReportingEnabled } from '@/hooks/use-error-reporting';
import { useTheme } from '@/hooks/use-theme';
import { setErrorReportingEnabled } from '@/utils/error-reporter';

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

const THEME_OPTIONS = [
  { value: 'system', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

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
  const data = useDbQuery(() => openSessionCountQuery(db).all(), [sessions]);
  const hasOpenSessions = (data[0]?.total ?? 0) > 0;
  const theme = useTheme();
  const sendErrors = useErrorReportingEnabled();
  const { preference, setPreference } = useThemePreference();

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
        {/* Rola em tela baixa: o título nunca fica cortado nem atrás dos botões. */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <ThemedView style={styles.hero}>
            <ThemedText type="title" style={styles.center}>
              Auxiliar de Jogos
            </ThemedText>
            <ThemedView style={styles.intro}>
              <ThemedText themeColor="textSecondary" style={styles.center}>
                Sorteio de times, rolagem de dados, roleta e mais para sua mesa*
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
            <PrimaryButton
              label="Sessões arquivadas"
              icon="archive-outline"
              variant="secondary"
              onPress={() => router.push('/arquivadas')}
            />
            {/* Cópia de segurança (RF-15.9): por enquanto só na versão web. */}
            {Platform.OS === 'web' && (
              <PrimaryButton
                label="Cópia de segurança"
                icon="backup-restore"
                variant="secondary"
                onPress={() => router.push('/copia-de-seguranca')}
              />
            )}
            {/* Feedback para quem faz o app (RF-20). */}
            <PrimaryButton
              label="Enviar feedback"
              icon="message-text-outline"
              variant="secondary"
              onPress={() => router.push('/feedback')}
            />
          </ThemedView>

          {/* Tema do app (RNF-11). */}
          <ThemedView style={styles.themeChoice}>
            <SegmentedControl
              label="Tema"
              accessibilityLabel="Tema"
              options={THEME_OPTIONS}
              value={preference}
              onChange={setPreference}
            />
          </ThemedView>

          {/* Registro de erros (RNF-13): o aviso e a opção de desligar. */}
          <ThemedView style={styles.errorChoice}>
            <CheckboxRow
              label="Enviar erros do app"
              checked={sendErrors}
              onChange={setErrorReportingEnabled}
            />
            <Notice text="Ajuda a corrigir falhas. Só detalhes técnicos, sem nomes nem palavras do jogo." />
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
              <ThemedText type="smallBold" style={[styles.center, { color: theme.onAccentSoft }]}>
                Novidades
              </ThemedText>
            </Pressable>
          )}
        </ScrollView>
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
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
  },
  // Cresce para centralizar o título quando sobra espaço, mas não encolhe
  // abaixo do próprio texto (com flex: 1 ele encolhia e ficava atrás dos botões).
  hero: {
    flexGrow: 1,
    paddingVertical: Spacing.five,
    alignItems: 'center',
    justifyContent: 'center',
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
  actions: {
    gap: Spacing.three,
  },
  themeChoice: {
    marginTop: Spacing.four,
  },
  errorChoice: {
    marginTop: Spacing.three,
    gap: Spacing.one,
  },
  version: {
    marginTop: Spacing.four,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
