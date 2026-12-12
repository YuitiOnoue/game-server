import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDatabase, useTemporaryDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { getSetting, INSTALL_HINT_DISMISSED, setSetting } from '@/db/settings-repository';
import { shouldSuggestInstall } from '@/domain/web-install';
import { applyWebUpdate, readBrowserInfo, useWebUpdateAvailable } from '@/hooks/use-web-app';

/**
 * Avisos da versão web na tela inicial: dados que o navegador não deixou abrir (RF-15.13),
 * versão nova pronta (RF-15.8) e, no Safari do iPhone, sugestão de adicionar à Tela de Início
 * (RF-15.7). Fora da web, não mostra nada.
 */
export function WebAppNotices() {
  const db = useDatabase();
  const temporary = useTemporaryDatabase();
  const updateAvailable = useWebUpdateAvailable();
  const [suggestInstall, setSuggestInstall] = useState(() => {
    const browser = readBrowserInfo();
    return (
      // Sem salvar, o "Entendi" não ficaria guardado e instalar não resolve o aviso de cima.
      !temporary &&
      browser !== null &&
      shouldSuggestInstall(browser, !!getSetting(db, INSTALL_HINT_DISMISSED))
    );
  });

  if (!temporary && !updateAvailable && !suggestInstall) return null;

  return (
    <View style={styles.container}>
      {temporary && (
        <View style={styles.block}>
          <Notice text="Este navegador não deixou abrir os dados salvos. Dá para usar o app, mas nada fica salvo: tudo some ao fechar a página." />
          <PrimaryButton
            label="Tentar de novo"
            icon={ACTION_ICONS.tentarDeNovo}
            variant="secondary"
            onPress={() => location.reload()}
          />
        </View>
      )}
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
