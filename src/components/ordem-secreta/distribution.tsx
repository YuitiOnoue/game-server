import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PassPhoneName } from '@/components/pass-phone';
import { ScreenFooter } from '@/components/screen-footer';
import { SecretCard } from '@/components/secret-card';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ScreenContent, Spacing } from '@/constants/theme';
import { pendingSecretOrderPlayers, type SecretOrderRound } from '@/domain/ordem-secreta';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import type { SalaDoJogo } from '@/hooks/use-sala-do-jogo';

export function SecretOrderNumber({
  number,
  visible,
  onChange,
  note,
  seen,
}: {
  number: number;
  visible: boolean;
  onChange: (visible: boolean) => void;
  note: string;
  seen?: boolean;
}) {
  return (
    <SecretCard
      visible={visible}
      onChange={onChange}
      prompt="Segure para ver seu número"
      note={note}
      alreadySeen={seen}
      visibleLabel={`Seu número é ${number}`}>
      <ThemedText type="title">{number}</ThemedText>
    </SecretCard>
  );
}

/** ORD-05.3: rever não confirma nem altera a rodada. Cada montagem começa coberta. */
export function SecretOrderNumberReview({ number }: { number: number }) {
  const [visible, setVisible] = useState(false);
  return (
    <SecretOrderNumber
      number={number}
      visible={visible}
      onChange={setVisible}
      note="Use para lembrar sua dica."
      seen
    />
  );
}

/** ORD-02, ORD-05: o cartão privado só abre no host para quem usa este aparelho. */
export function SecretOrderDistribution({
  round,
  colors,
  room,
  hostNumber,
  onConfirm,
}: {
  round: SecretOrderRound;
  colors: PlayerColorMap;
  room: SalaDoJogo | null;
  hostNumber?: number;
  onConfirm: (playerId: number) => void;
}) {
  const pending = pendingSecretOrderPlayers(round);
  const player =
    pending.find(({ id }) => id === room?.hostId) ??
    pending.find(({ id }) => !room?.conectados.includes(id));
  const progress = room && (
    <View style={styles.progress} accessibilityLiveRegion="polite">
      <ThemedText type="smallBold">{`${round.dealt} de ${round.players.length} já viram`}</ThemedText>
      <ThemedText type="small">{`Faltam: ${pending.map(({ name }) => name).join(', ')}`}</ThemedText>
    </View>
  );
  if (!player) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Aguardando os números
        </ThemedText>
        <ThemedText>Quem está na sala confirma no próprio celular.</ThemedText>
        {progress}
        {hostNumber !== undefined && (
          <SecretOrderNumberReview key={hostNumber} number={hostNumber} />
        )}
      </ScrollView>
    );
  }
  return (
    <DistributionCard
      key={player.id}
      player={player}
      color={colors[player.id]}
      progress={progress}
      step={`${round.dealt + 1} de ${round.players.length}`}
      last={pending.length === 1}
      onConfirm={() => onConfirm(player.id)}
    />
  );
}

function DistributionCard({
  player,
  color,
  progress,
  step,
  last,
  onConfirm,
}: {
  player: SecretOrderRound['players'][number];
  color: PlayerColorMap[number];
  progress: ReactNode;
  step: string;
  last: boolean;
  onConfirm: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <PassPhoneName name={player.name} color={color} note={progress ? undefined : step} />
        <SecretOrderNumber
          number={player.number}
          visible={visible}
          onChange={(next) => {
            setVisible(next);
            if (next) setSeen(true);
          }}
          note="Só você olha. Memorize antes de passar."
        />
        {progress}
      </ScrollView>
      <ScreenFooter>
        <SwipeToReveal
          label={last ? 'Deslize para ordenar' : 'Deslize para passar'}
          actionLabel={last ? 'Começar a ordenar' : 'Passar o celular'}
          hint="Confirme depois de ver o seu número"
          disabled={!seen}
          onReveal={() => {
            setVisible(false);
            onConfirm();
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
  progress: { width: '100%', gap: Spacing.one },
});
