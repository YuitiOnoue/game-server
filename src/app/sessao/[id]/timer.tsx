import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CountdownTimer } from '@/components/countdown-timer';
import { DurationStepper } from '@/components/duration-stepper';
import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { getTimer, saveTimer } from '@/db/timer-repository';
import {
  clockRemaining,
  createChessClock,
  formatRemaining,
  formatSeconds,
  nextPlayer,
  pauseClock,
  startClock,
  takeExpired,
  type ChessClock,
  type TimerAlert,
  type TimerMode,
  type TimerSettings,
} from '@/domain/timer';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';
import { useTimerAlert } from '@/hooks/use-timer-alert';

const MODES = [
  { value: 'turn', label: 'Por turno' },
  { value: 'chess', label: 'Relógio de xadrez' },
] as const;

/** Timer da sessão (RF-04): tempo por turno ou relógio de xadrez. */
export default function TimerScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const [saved] = useState(() => getTimer(db, sessionId));
  const [settings, setSettings] = useState<TimerSettings>(saved.settings);
  const [clock, setClock] = useState<ChessClock | null>(saved.clock);
  // Muda a cada alteração da configuração, para o timer por turno recomeçar.
  const [turnKey, setTurnKey] = useState(0);
  const [turnLeftMs, setTurnLeftMs] = useState(saved.turnLeftMs);

  const updateSettings = (changes: Partial<TimerSettings>) => {
    const next = { ...settings, ...changes };
    setSettings(next);
    setTurnLeftMs(null);
    setTurnKey((k) => k + 1);
    saveTimer(db, sessionId, { settings: next, turnLeftMs: null });
  };

  const updateClock = (next: ChessClock | null) => {
    setClock(next);
    saveTimer(db, sessionId, { clock: next });
  };

  const settingsCard = <Settings settings={settings} onChange={updateSettings} />;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Timer' }} />
      <KeepAwake />
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        {settings.mode === 'turn' ? (
          <>
            {settingsCard}
            <CountdownTimer
              key={turnKey}
              seconds={settings.seconds}
              alert={settings.alert}
              autoStart={false}
              savedLeftMs={turnLeftMs}
              size="large"
              onSave={(leftMs) => saveTimer(db, sessionId, { turnLeftMs: leftMs })}
            />
          </>
        ) : clock ? (
          <ChessClockView
            clock={clock}
            alert={settings.alert}
            onChange={updateClock}
            onNew={() => updateClock(null)}
          />
        ) : (
          <>
            {settingsCard}
            <NewChessClock
              sessionId={sessionId}
              seconds={settings.seconds}
              onStart={(players) => updateClock(createChessClock(players, settings.seconds))}
            />
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

function Settings({
  settings,
  onChange,
}: {
  settings: TimerSettings;
  onChange: (changes: Partial<TimerSettings>) => void;
}) {
  const theme = useTheme();
  const setAlert = (changes: Partial<TimerAlert>) => onChange({ alert: { ...settings.alert, ...changes } });
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <SegmentedControl<TimerMode>
        options={MODES}
        value={settings.mode}
        onChange={(mode) => onChange({ mode })}
        accessibilityLabel="Modo do timer"
      />
      <ThemedText type="smallBold">
        {settings.mode === 'turn' ? 'Tempo de cada turno' : 'Tempo total de cada jogador'}
      </ThemedText>
      <DurationStepper value={settings.seconds} onChange={(seconds) => onChange({ seconds })} />
      <CheckboxRow label="Vibrar ao zerar" checked={settings.alert.vibrate} onChange={(vibrate) => setAlert({ vibrate })} />
      <CheckboxRow label="Bipe ao zerar" checked={settings.alert.sound} onChange={(sound) => setAlert({ sound })} />
    </View>
  );
}

function NewChessClock({
  sessionId,
  seconds,
  onStart,
}: {
  sessionId: number;
  seconds: number;
  onStart: (players: { id: number; name: string }[]) => void;
}) {
  const db = useDatabase();
  const start = () => onStart(sessionPlayersQuery(db, sessionId).all());
  const [count] = useState(() => sessionPlayersQuery(db, sessionId).all().length);
  if (count < 2) return <Notice text="O relógio de xadrez precisa de pelo menos 2 jogadores na sessão." />;
  return (
    <>
      <Notice
        text={`Cada jogador tem ${formatSeconds(seconds)} no total, na ordem da tela Jogadores. Toque em "Próximo" ao terminar a sua vez.`}
      />
      <PrimaryButton label="Começar relógio" onPress={start} />
    </>
  );
}

/** RF-04.2: relógio de xadrez. Quem fica sem tempo só recebe um aviso (RF-04.7). */
function ChessClockView({
  clock,
  alert,
  onChange,
  onNew,
}: {
  clock: ChessClock;
  alert: TimerAlert;
  onChange: (clock: ChessClock) => void;
  onNew: () => void;
}) {
  const theme = useTheme();
  const fireAlert = useTimerAlert(alert);
  const [now, setNow] = useState(() => Date.now());
  const [confirmNew, setConfirmNew] = useState(false);
  const running = clock.runningSince !== null;

  // Relógio da tela e aviso de tempo esgotado, uma vez por jogador.
  const latest = useRef({ clock, onChange, fireAlert });
  useLayoutEffect(() => {
    latest.current = { clock, onChange, fireAlert };
  });
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      const { clock: current, onChange: change, fireAlert: alertNow } = latest.current;
      const result = takeExpired(current, time);
      if (result.expired.length > 0) {
        alertNow();
        change(result.clock);
      }
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [running]);

  // Ao sair da tela ou minimizar o app, o relógio pausa e fica salvo.
  useEffect(() => {
    const pause = () => {
      const { clock: current, onChange: change } = latest.current;
      if (current.runningSince !== null) change(pauseClock(current, Date.now()));
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') pause();
    });
    return () => {
      subscription.remove();
      pause();
    };
  }, []);

  const current = clock.players[clock.current];
  const currentLeft = clockRemaining(clock, clock.current, now);
  const expiredNames = clock.expired.map((i) => clock.players[i]?.name).filter(Boolean);

  return (
    <>
      <View style={[styles.card, styles.currentCard, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          Vez de
        </ThemedText>
        <ThemedText type="title" style={styles.centerText} accessibilityLabel={`Vez de ${current?.name}`}>
          {current?.name}
        </ThemedText>
        <ThemedText
          type="title"
          style={[styles.bigTime, currentLeft === 0 && { color: theme.danger }]}
          accessibilityLabel={`Tempo de ${current?.name}: ${formatRemaining(currentLeft)}`}>
          {formatRemaining(currentLeft)}
        </ThemedText>
        {running ? (
          <PrimaryButton label="Próximo" style={styles.next} onPress={() => onChange(nextPlayer(clock, Date.now()))} />
        ) : (
          <PrimaryButton
            label={clock.started ? 'Retomar' : 'Iniciar'}
            style={styles.next}
            onPress={() => onChange(startClock(clock, Date.now()))}
          />
        )}
      </View>

      {expiredNames.length > 0 && <Notice text={`Tempo esgotado: ${expiredNames.join(', ')}.`} />}

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        {clock.players.map((player, index) => {
          const left = clockRemaining(clock, index, now);
          const isCurrent = index === clock.current;
          return (
            <View key={player.id} style={styles.row}>
              <ThemedText type={isCurrent ? 'smallBold' : 'default'} style={styles.grow} numberOfLines={1}>
                {isCurrent ? '▶ ' : ''}
                {player.name}
              </ThemedText>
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
        <PrimaryButton label="Pausar" variant="secondary" onPress={() => onChange(pauseClock(clock, Date.now()))} />
      )}
      <PrimaryButton label="Novo relógio" variant="danger" onPress={() => setConfirmNew(true)} />

      <ConfirmDialog
        visible={confirmNew}
        title="Começar um novo relógio?"
        message="O tempo de todos é descartado e você volta para a configuração."
        confirmLabel="Novo relógio"
        tone="danger"
        onConfirm={() => {
          setConfirmNew(false);
          onNew();
        }}
        onCancel={() => setConfirmNew(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  currentCard: {
    alignItems: 'stretch',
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
