import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { missingPlayers } from '@/domain/player-count';

type GameButtonProps = Omit<ComponentProps<typeof PrimaryButton>, 'disabled'> & {
  minPlayers: number;
  playerCount: number;
};

/**
 * Botão de um jogo do menu da sessão (RF-10.13): com poucos jogadores, fica desabilitado, com
 * quantos faltam escrito embaixo.
 */
export function GameButton({ minPlayers, playerCount, ...button }: GameButtonProps) {
  const reason = missingPlayers(minPlayers, playerCount);
  if (!reason) return <PrimaryButton {...button} />;
  return (
    <View style={styles.container}>
      <PrimaryButton {...button} disabled accessibilityLabel={`${button.label}. ${reason}`} />
      {/* O leitor de tela já ouve o motivo no nome do botão. */}
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.reason}
        aria-hidden
        importantForAccessibility="no">
        {reason}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  reason: {
    textAlign: 'center',
  },
});
