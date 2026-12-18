import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { InlinePlayerName, InlinePlayerNames } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import {
  clockRemaining,
  formatRemaining,
  nextPlayer,
  pauseClock,
  startClock,
  takeExpired,
  type PlayerClock,
  type TimerAlert,
} from '@/domain/timer';
import { useOnLeave, useTicker } from '@/hooks/use-app-lifecycle';
import { useTheme } from '@/hooks/use-theme';
import { useTimerAlert } from '@/hooks/use-timer-alert';

/**
 * RF-04.2: tempo total por jogador, na ordem definida ao começar. Quem fica sem tempo
 * só recebe um aviso (RF-04.7). No modo por time (RF-04.16) cada linha é um time, com
 * os jogadores dele; `colors` traz a cor de cada time (RF-05.14).
 */
export function PlayerClockView({
  clock,
  colors,
  alert,
  onChange,
  onNew,
}: {
  clock: PlayerClock;
  colors: PlayerColorMap;
  alert: TimerAlert;
  onChange: (clock: PlayerClock) => void;
  onNew: () => void;
}) {
  const theme = useTheme();
  const fireAlert = useTimerAlert(alert);
  const [now, setNow] = useState(() => Date.now());
  const [confirmNew, setConfirmNew] = useState(false);
  const running = clock.runningSince !== null;

  // Relógio da tela e aviso de tempo esgotado, uma vez por jogador.
  useTicker(running, () => {
    const time = Date.now();
    setNow(time);
    const result = takeExpired(clock, time);
    if (result.expired.length > 0) {
      fireAlert();
      onChange(result.clock);
    }
  });

  // Ao sair da tela ou minimizar o app, o relógio pausa e fica salvo.
  // Marca que o relógio foi descartado, para a pausa ao sair da tela não trazê-lo de volta.
  const discarded = useRef(false);
  useOnLeave(() => {
    if (!discarded.current && clock.runningSince !== null) onChange(pauseClock(clock, Date.now()));
  });

  const current = clock.players[clock.current];
  const currentLeft = clockRemaining(clock, clock.current, now);
  const expired = clock.expired.flatMap((i) => {
    const player = clock.players[i];
    return player ? [{ name: player.name, color: colors[player.id] }] : [];
  });

  return (
    <>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          Vez de
        </ThemedText>
        <ThemedText
          type="title"
          style={styles.centerText}
          accessibilityLabel={`Vez de ${current?.name}`}>
          {current && <InlinePlayerName name={current.name} color={colors[current.id]} />}
        </ThemedText>
        {current?.members && (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            {membersOf(current.members)}
          </ThemedText>
        )}
        <ThemedText
          type="title"
          style={[styles.bigTime, currentLeft === 0 && { color: theme.danger }]}
          accessibilityLabel={`Tempo de ${current?.name}: ${formatRemaining(currentLeft)}`}>
          {formatRemaining(currentLeft)}
        </ThemedText>
        {running ? (
          <PrimaryButton
            label="Próximo"
            icon="skip-next"
            style={styles.next}
            onPress={() => onChange(nextPlayer(clock, Date.now()))}
          />
        ) : (
          <PrimaryButton
            label={clock.started ? 'Retomar' : 'Começar'}
            icon="play"
            style={styles.next}
            onPress={() => onChange(startClock(clock, Date.now()))}
          />
        )}
      </View>

      {expired.length > 0 && (
        <Notice
          accessibilityLabel={`Tempo esgotado: ${expired.map((p) => p.name).join(', ')}.`}
          text={
            <>
              Tempo esgotado: <InlinePlayerNames names={expired} />.
            </>
          }
        />
      )}

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {clock.players.map((player, index) => {
          const left = clockRemaining(clock, index, now);
          const isCurrent = index === clock.current;
          return (
            <View key={player.id} style={styles.row}>
              <View style={styles.grow}>
                <ThemedText type={isCurrent ? 'smallBold' : 'default'} numberOfLines={1}>
                  {isCurrent ? '▶ ' : ''}
                  <InlinePlayerName name={player.name} color={colors[player.id]} />
                </ThemedText>
                {player.members && (
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                    {membersOf(player.members)}
                  </ThemedText>
                )}
              </View>
              <ThemedText
                type={isCurrent ? 'smallBold' : 'default'}
                style={[styles.tabular, left === 0 && { color: theme.danger }]}
                accessibilityLabel={`${player.name}: ${formatRemaining(left)}`}>
                {formatRemaining(left)}
              </ThemedText>
            </View>
          );
        })}
      </View>

      {running && (
        <PrimaryButton
          label="Pausar"
          icon="pause"
          variant="secondary"
          onPress={() => onChange(pauseClock(clock, Date.now()))}
        />
      )}
      {/* RF-04.14: "Voltar" descarta o relógio e volta para a configuração, com confirmação. */}
      <PrimaryButton
        label="Voltar"
        icon="arrow-left"
        variant="secondary"
        accessibilityLabel="Voltar para a configuração"
        onPress={() => setConfirmNew(true)}
      />

      <ConfirmDialog
        visible={confirmNew}
        title="Voltar para a configuração?"
        message="O tempo de todos é descartado."
        confirmLabel="Voltar"
        tone="danger"
        onConfirm={() => {
          setConfirmNew(false);
          discarded.current = true;
          onNew();
        }}
        onCancel={() => setConfirmNew(false)}
      />
    </>
  );
}

function membersOf(members: readonly { name: string }[]): string {
  return members.map((m) => m.name).join(', ');
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  centerText: {
    textAlign: 'center',
  },
  bigTime: {
    textAlign: 'center',
    fontSize: 80,
    lineHeight: 92,
    fontVariant: ['tabular-nums'],
  },
  next: {
    minHeight: 96,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
