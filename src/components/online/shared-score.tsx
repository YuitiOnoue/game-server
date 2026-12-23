import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { Spacing } from '@/constants/theme';
import type { SharedScoreView } from '@/domain/online/shared-score';
import { formatRemaining } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';

type SharedTimer = NonNullable<
  Extract<SharedScoreView, { tela: 'partida-compartilhada' }>['timer']
>;

function GuestClock({ timer }: { timer: SharedTimer }) {
  const [secondsLeft, setSecondsLeft] = useState(timer.remainingMs);
  // Cada amostra do host inicia a contagem usando apenas o relógio local do convidado.
  const [deadline] = useState(() =>
    timer.endsAt === null ? null : Date.now() + timer.remainingMs,
  );
  useTicker(deadline !== null && secondsLeft > 0, () => {
    if (deadline !== null) setSecondsLeft(Math.max(0, deadline - Date.now()));
  });
  return (
    <TimerReadout
      label="Tempo restante"
      text={formatRemaining(secondsLeft)}
      expired={secondsLeft === 0}
    />
  );
}

export function SharedScore({ view }: { view: SharedScoreView }) {
  return (
    <View style={styles.content}>
      <ThemedText type="title">
        {view.tela === 'partida-compartilhada' ? view.title : 'Pontos no Impostor'}
      </ThemedText>
      {view.tela === 'partida-compartilhada' && (
        <>
          {view.turn && <ThemedText type="subtitle">Vez de {view.turn}</ThemedText>}
          {view.timer && (
            <GuestClock key={`${view.timer.endsAt}:${view.timer.remainingMs}`} timer={view.timer} />
          )}
        </>
      )}
      {view.scores.map(({ key, name, points }) => (
        <View
          key={key}
          style={styles.row}
          accessible
          accessibilityLabel={`Pontos de ${name}: ${points}`}>
          <ThemedText style={styles.name}>{name}</ThemedText>
          <ThemedText type="subtitle">{points}</ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { flex: 1 },
});
