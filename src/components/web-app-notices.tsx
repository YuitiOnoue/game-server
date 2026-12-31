import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InAppNotice } from '@/components/in-app-notice';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase, useTemporaryDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { getSetting, INSTALL_HINT_DISMISSED, setSetting } from '@/db/settings-repository';
import { shouldSuggestInstall } from '@/domain/web-install';
import {
  applyWebUpdate,
  claimWebUpdateNotice,
  readBrowserInfo,
  useWebUpdateAvailable,
} from '@/hooks/use-web-app';
import { downloadBackup } from '@/utils/download-backup';

/**
 * Avisos da versão web na tela inicial: dados que o navegador não deixou abrir (RF-15.13),
 * versão nova pronta (RF-15.8) e, no Safari do iPhone, sugestão de adicionar à Tela de Início
 * (RF-15.7). Fora da web, não mostra nada.
 */
export function WebAppNotices({ updatesOnly = false }: { updatesOnly?: boolean }) {
  const db = useDatabase();
  const temporary = useTemporaryDatabase();
  const updateAvailable = useWebUpdateAvailable();
  const [noticeVisible, setNoticeVisible] = useState(false);
  useEffect(() => {
    if (!updatesOnly && updateAvailable && claimWebUpdateNotice()) setNoticeVisible(true);
    if (!updateAvailable) setNoticeVisible(false);
  }, [updateAvailable, updatesOnly]);
  const [pending, setPending] = useState<'retry' | 'update' | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ text: string; failed?: boolean } | null>(
    null,
  );
  const [suggestInstall, setSuggestInstall] = useState(() => {
    const browser = readBrowserInfo();
    return (
      // Sem salvar, o "Entendi" não ficaria guardado e instalar não resolve o aviso de cima.
      !updatesOnly &&
      !temporary &&
      browser !== null &&
      shouldSuggestInstall(browser, !!getSetting(db, INSTALL_HINT_DISMISSED))
    );
  });

  if (!updateAvailable && (updatesOnly || (!temporary && !suggestInstall))) return null;

  const openConfirmation = (action: 'retry' | 'update') => {
    setBackupFeedback(null);
    setPending(action);
  };

  const exportBackup = () => {
    try {
      setBackupFeedback({ text: `Cópia salva: ${downloadBackup(db)}` });
    } catch {
      setBackupFeedback({
        text: 'Não foi possível exportar a cópia. Tente de novo.',
        failed: true,
      });
    }
  };

  return (
    <View style={styles.container}>
      {!updatesOnly && temporary && (
        <View style={styles.block}>
          <Notice text="Este navegador não deixou abrir os dados salvos. Nesta aba, tudo some ao fechar ou recarregar a página." />
          <PrimaryButton
            label="Tentar de novo"
            icon={ACTION_ICONS.tentarDeNovo}
            variant="secondary"
            onPress={() => openConfirmation('retry')}
          />
        </View>
      )}
      {updateAvailable && (
        <View style={styles.block}>
          <Notice text="Nova versão disponível." />
          <PrimaryButton
            label="Atualizar"
            icon={ACTION_ICONS.atualizar}
            onPress={() => (temporary ? openConfirmation('update') : applyWebUpdate())}
          />
        </View>
      )}
      {!updatesOnly && suggestInstall && (
        <View style={styles.block}>
          <Notice text="Para não perder os dados, toque em Compartilhar e depois em Adicionar à Tela de Início." />
          <PrimaryButton
            label="Entendi"
            icon={ACTION_ICONS.confirmar}
            variant="secondary"
            onPress={() => {
              setSetting(db, INSTALL_HINT_DISMISSED, '1');
              setSuggestInstall(false);
            }}
          />
        </View>
      )}
      {!updatesOnly && updateAvailable && noticeVisible && (
        <InAppNotice
          title="Nova versão disponível!"
          message="A atualização está pronta."
          onDismiss={() => setNoticeVisible(false)}
        />
      )}
      {pending && (
        <ConfirmDialog
          visible
          title={pending === 'retry' ? 'Recarregar a página?' : 'Atualizar o app?'}
          message="Os dados desta aba serão apagados. Para guardá-los, exporte uma cópia antes."
          confirmLabel={pending === 'retry' ? 'Recarregar e apagar' : 'Atualizar e apagar'}
          tone="danger"
          secondaryAction={{
            label: 'Exportar cópia de segurança',
            icon: ACTION_ICONS.exportar,
            onPress: exportBackup,
          }}
          onConfirm={() => {
            setPending(null);
            if (pending === 'retry') location.reload();
            else applyWebUpdate();
          }}
          onCancel={() => setPending(null)}>
          {backupFeedback && (
            <Notice text={backupFeedback.text} tone={backupFeedback.failed ? 'info' : 'success'} />
          )}
        </ConfirmDialog>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
    marginBottom: Spacing.four,
  },
  block: {
    gap: Spacing.two,
  },
});
