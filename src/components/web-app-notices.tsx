import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { getSetting, INSTALL_HINT_DISMISSED, setSetting } from '@/db/settings-repository';
import { shouldSuggestInstall } from '@/domain/web-install';
import { applyWebUpdate, readBrowserInfo, useWebUpdateAvailable } from '@/hooks/use-web-app';

/**
 * Avisos da versão web na tela inicial: versão nova pronta (RF-15.8) e, no Safari do iPhone,
 * sugestão de adicionar à Tela de Início (RF-15.7). Fora da web, não mostra nada.
 */
export function WebAppNotices() {
  const db = useDatabase();
  const updateAvailable = useWebUpdateAvailable();
  const [suggestInstall, setSuggestInstall] = useState(() => {
    const browser = readBrowserInfo();
    return (
      browser !== null && shouldSuggestInstall(browser, !!getSetting(db, INSTALL_HINT_DISMISSED))
    );
  });

  if (!updateAvailable && !suggestInstall) return null;

  return (
    <View style={styles.container}>
      {updateAvailable && (
        <View style={styles.block}>
          <Notice text="Nova versão disponível." />
          <PrimaryButton label="Atualizar" icon={ACTION_ICONS.atualizar} onPress={applyWebUpdate} />
        </View>
      )}
      {suggestInstall && (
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
