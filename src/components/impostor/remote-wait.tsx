import type { ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { InlinePlayerNames } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { MaxContentWidth, Spacing } from '@/constants/theme';

type RemoteWaitProps = {
  title: string;
  /** Ex.: "2 de 5 já viram". */
  progress: string;
  /** Quem ainda falta, no próprio celular. */
  waitingFor: readonly { name: string; color?: string }[];
  /** Mostrar neste celular, no passa e repassa, para quem falta (aparelho sem bateria etc.). */
  onUseThisPhone: () => void;
  /** Texto do botão; padrão "Mostrar neste celular". */
  useThisPhoneLabel?: string;
  children?: ReactNode;
};

/**
 * Host esperando os jogadores conectados responderem no próprio aparelho (IMP-10.1, IMP-10.4).
 * Não mostra segredo nem voto, só quem falta.
 */
export function RemoteWait({
  title,
  progress,
  waitingFor,
  onUseThisPhone,
  useThisPhoneLabel = 'Mostrar neste celular',
  children,
}: RemoteWaitProps) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ActivityIndicator size="large" />
      <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {progress}
      </ThemedText>
      <ThemedText
        style={styles.center}
        accessibilityLabel={`Faltam: ${waitingFor.map((p) => p.name).join(', ')}`}>
        Faltam: <InlinePlayerNames names={waitingFor} />
      </ThemedText>
      <View style={styles.buttons}>
        <PrimaryButton
          icon={ACTION_ICONS.mostrarNesteCelular}
          label={useThisPhoneLabel}
          variant="secondary"
          onPress={onUseThisPhone}
        />
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  buttons: {
    alignSelf: 'stretch',
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
});
