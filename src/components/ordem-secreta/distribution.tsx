import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { PassPhoneName } from '@/components/pass-phone';
import { ScreenFooter } from '@/components/screen-footer';
import { SecretCard } from '@/components/secret-card';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ScreenContent, Spacing } from '@/constants/theme';
import type { SecretOrderRound } from '@/domain/ordem-secreta';
import type { PlayerColorMap } from '@/hooks/use-player-colors';

/** ORD-02: a tela é remontada a cada jogador, com o seu número coberto. */
export function SecretOrderDistribution({
  round,
  colors,
  onConfirm,
}: {
  round: SecretOrderRound;
  colors: PlayerColorMap;
  onConfirm: (playerId: number) => void;
}) {
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);
  const player = round.players[round.dealt];
  const last = round.dealt === round.players.length - 1;

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <PassPhoneName
          name={player.name}
          color={colors[player.id]}
          note={`${round.dealt + 1} de ${round.players.length}`}
        />
        <SecretCard
          visible={visible}
          onChange={(next) => {
            setVisible(next);
            if (next) setSeen(true);
          }}
          prompt="Segure para ver seu número"
          note="Só você olha. Memorize antes de passar."
          visibleLabel={`Seu número é ${player.number}`}>
          <ThemedText type="title">{player.number}</ThemedText>
        </SecretCard>
      </ScrollView>
      <ScreenFooter>
        <SwipeToReveal
          label={last ? 'Deslize para ordenar' : 'Deslize para passar'}
          actionLabel={last ? 'Começar a ordenar' : 'Passar o celular'}
          hint="Confirme depois de ver o seu número"
          disabled={!seen}
          onReveal={() => {
            setVisible(false);
            onConfirm(player.id);
          }}
        />
      </ScreenFooter>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    ...ScreenContent,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
});
