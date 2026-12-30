import { router } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import type { ThemePreference } from '@/domain/theme-preference';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useThemePreference } from '@/hooks/use-color-scheme';
import { useErrorReportingEnabled } from '@/hooks/use-error-reporting';
import { setErrorReportingEnabled } from '@/utils/error-reporter';

const THEME_OPTIONS = [
  { value: 'system', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

/** Ajustes gerais do app (RNF-11, RNF-13), com acesso a backup e feedback. */
export default function AjustesScreen() {
  const bottomInset = useBottomInsetPadding();
  const { preference, setPreference } = useThemePreference();
  const sendErrors = useErrorReportingEnabled();

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        <SegmentedControl
          label="Tema"
          accessibilityLabel="Tema"
          options={THEME_OPTIONS}
          value={preference}
          onChange={setPreference}
        />
        <View style={styles.errorChoice}>
          <CheckboxRow
            label="Enviar erros do app"
            checked={sendErrors}
            onChange={setErrorReportingEnabled}
          />
          <Notice text="Ajuda a corrigir falhas. Só detalhes técnicos, sem nomes nem palavras do jogo." />
        </View>
        {/* Cópia de segurança (RF-15.9): só na versão web. */}
        {Platform.OS === 'web' && (
          <PrimaryButton
            label="Cópia de segurança"
            icon="backup-restore"
            variant="secondary"
            onPress={() => router.push('/copia-de-seguranca')}
          />
        )}
        <PrimaryButton
          label="Enviar feedback"
          icon="message-text-outline"
          variant="secondary"
          onPress={() => router.push('/feedback')}
        />
      </ScrollView>
    </ThemedView>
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
  errorChoice: {
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
});
