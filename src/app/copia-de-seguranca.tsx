import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase, useTemporaryDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  BackupError,
  backupFileName,
  createBackup,
  MAX_FILE_CHARS,
  parseBackup,
  restoreBackup,
  type ParsedBackup,
} from '@/db/backup';
import { useThemePreference } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { downloadTextFile, pickTextFile } from '@/utils/web-files';

const appVersion = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null;

function describeBackup(backup: ParsedBackup): string {
  const date = new Date(backup.criadaEm).toLocaleDateString('pt-BR');
  const sessions = backup.sessionCount === 1 ? '1 sessão' : `${backup.sessionCount} sessões`;
  return `A cópia de ${date} tem ${sessions}. Todos os dados deste navegador serão trocados pelos dela.`;
}

/**
 * Cópia de segurança (RF-15.9): exportar todos os dados num arquivo e importar esse arquivo,
 * neste ou em outro navegador. Só na versão web por enquanto.
 */
export default function BackupScreen() {
  const db = useDatabase();
  const temporary = useTemporaryDatabase();
  const theme = useTheme();
  const { reloadPreference } = useThemePreference();
  const [exportedName, setExportedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<ParsedBackup | null>(null);

  if (Platform.OS !== 'web') {
    return (
      <ThemedView style={[styles.container, styles.content]}>
        <Notice text="A cópia de segurança por enquanto só existe na versão web." />
      </ThemedView>
    );
  }

  const onExport = () => {
    setError(null);
    const name = backupFileName();
    downloadTextFile(name, JSON.stringify(createBackup(db, appVersion)));
    setExportedName(name);
  };

  const onImport = async () => {
    setError(null);
    setExportedName(null);
    try {
      const text = await pickTextFile('application/json,.json', MAX_FILE_CHARS);
      if (text === null) return;
      setPending(parseBackup(text));
    } catch (caught) {
      setError(
        caught instanceof BackupError
          ? caught.message
          : 'Não deu para ler esse arquivo. Escolha a cópia de segurança do app.',
      );
    }
  };

  const onConfirmImport = () => {
    if (!pending) return;
    try {
      restoreBackup(db, pending);
    } catch (caught) {
      setPending(null);
      setError(caught instanceof BackupError ? caught.message : String(caught));
      return;
    }
    // Recarregar apagaria a cópia que acabou de entrar no banco em memória (RF-15.13).
    if (temporary) {
      reloadPreference();
      setPending(null);
      router.dismissTo('/');
    } else {
      window.location.assign('/');
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText>
          Guarde num arquivo todas as sessões, jogadores, presets, palavras e históricos. Com ele,
          os dados voltam neste ou em outro navegador.
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          Importar troca todos os dados deste navegador pelos do arquivo.
        </ThemedText>
        <PrimaryButton
          icon={ACTION_ICONS.importar}
          label="Importar"
          variant="secondary"
          onPress={onImport}
        />
        {exportedName && <Notice tone="success" text={`Cópia salva: ${exportedName}`} />}
        {error && (
          <ThemedText style={{ color: theme.danger }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton icon={ACTION_ICONS.exportar} label="Exportar" onPress={onExport} />
      </ScreenFooter>
      <ConfirmDialog
        visible={pending !== null}
        title="Importar cópia?"
        message={pending ? describeBackup(pending) : ''}
        confirmLabel="Importar"
        tone="danger"
        onConfirm={onConfirmImport}
        onCancel={() => setPending(null)}
      />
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
});
