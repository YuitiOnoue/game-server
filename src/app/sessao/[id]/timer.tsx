import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { CountdownTimer } from '@/components/countdown-timer';
import { useDatabase } from '@/components/database-provider';
import { DurationStepper } from '@/components/duration-stepper';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { TeamList } from '@/components/team-list';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ChessClockView } from '@/components/timer/chess-clock-view';
import { PlayerClockView } from '@/components/timer/player-clock-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { getTimer, saveTimer } from '@/db/timer-repository';
import { useLastDraw } from '@/db/use-last-draw';
import { createChessClock, type ChessClock } from '@/domain/chess-clock';
import { shuffle } from '@/domain/random';
import {
  CHESS_PRESETS,
  countFilledTeams,
  createPlayerClock,
  createTeamClock,
  formatSeconds,
  formatTimeControl,
  MAX_CHESS_INCREMENT,
  MAX_CHESS_MINUTES,
  MIN_CHESS_MINUTES,
  stepChessMinutes,
  type PlayerClock,
  type PlayerOrder,
  type TimerAlert,
  type TimerMode,
  type TimerSettings,
} from '@/domain/timer';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColors, usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

const MODES: SegmentOption<TimerMode>[] = [
  { value: 'turn', label: 'Por turno' },
  { value: 'player', label: 'Por jogador' },
  { value: 'team', label: 'Por time' },
  { value: 'chess', label: 'Relógio de xadrez' },
];

const ORDER: SegmentOption<PlayerOrder>[] = [
  { value: 'list', label: 'Ordem da lista' },
  { value: 'shuffle', label: 'Sortear' },
];

const TEAM_ORDER: SegmentOption<PlayerOrder>[] = [
  { value: 'list', label: 'Ordem dos times' },
  { value: 'shuffle', label: 'Sortear' },
];

const PRESETS: SegmentOption<string>[] = CHESS_PRESETS.map((control) => ({
  value: formatTimeControl(control),
  label: formatTimeControl(control),
  accessibilityLabel: `${control.baseSeconds / 60} minutos mais ${control.incrementSeconds} segundos`,
}));

/** Timer da sessão (RF-04): por turno, por jogador, por time ou relógio de xadrez. */
export default function TimerScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const teamColor = usePlayerPalette();
  // RF-04.16: o modo por time usa os times do último sorteio (RF-02.9).
  const lastDraw = useLastDraw(db, sessionId);
  const [saved] = useState(() => getTimer(db, sessionId));
  const [settings, setSettings] = useState<TimerSettings>(saved.settings);
  const [clock, setClock] = useState<PlayerClock | null>(saved.clock);
  const [chessClock, setChessClock] = useState<ChessClock | null>(saved.chessClock);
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

  const updateClock = (next: PlayerClock | null) => {
    setClock(next);
    saveTimer(db, sessionId, { clock: next });
  };

  const updateChessClock = (next: ChessClock | null) => {
    setChessClock(next);
    saveTimer(db, sessionId, { chessClock: next });
  };

  const startPlayerClock = () => {
    const players = sessionPlayersQuery(db, sessionId).all();
    const ordered = settings.playerOrder === 'shuffle' ? shuffle(players, Math.random) : players;
    updateClock(createPlayerClock(ordered, settings.seconds, settings.resetOnPass));
  };

  const startTeamClock = () => {
    if (!lastDraw) return;
    const teams = lastDraw.teams.map((team) => team.map((m) => ({ id: m.playerId, name: m.name })));
    const order = settings.playerOrder === 'shuffle' ? shuffle : undefined;
    updateClock(
      createTeamClock(
        teams,
        settings.seconds,
        settings.resetOnPass,
        order && ((list) => order(list, Math.random)),
      ),
    );
  };

  // RF-05.14: no relógio por time, cada time aparece com a cor dele.
  const clockColors =
    clock?.kind === 'team'
      ? Object.fromEntries(clock.players.map((team) => [team.id, teamColor(team.id)]))
      : colors;

  // RF-04.10: o relógio de xadrez ocupa a tela toda, sem rolagem.
  if (settings.mode === 'chess' && chessClock) {
    return (
      <ThemedView style={[styles.container, bottomInset]}>
        <Stack.Screen options={{ title: 'Relógio de xadrez' }} />
        <KeepAwake />
        <ChessClockView
          clock={chessClock}
          alert={settings.alert}
          onChange={updateChessClock}
          onNew={() => updateChessClock(null)}
        />
      </ThemedView>
    );
  }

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
              savedLeftMs={turnLeftMs}
              size="large"
              onSave={(leftMs) => saveTimer(db, sessionId, { turnLeftMs: leftMs })}
            />
          </>
        ) : settings.mode === 'chess' ? (
          <>
            {settingsCard}
            <PrimaryButton
              label="Começar relógio"
              icon="play"
              onPress={() => updateChessClock(createChessClock(settings.chess))}
            />
          </>
        ) : clock ? (
          <PlayerClockView
            clock={clock}
            colors={clockColors}
            alert={settings.alert}
            onChange={updateClock}
            onNew={() => updateClock(null)}
          />
        ) : settings.mode === 'team' ? (
          <>
            {settingsCard}
            <NewTeamClock
              sessionId={sessionId}
              settings={settings}
              teams={lastDraw?.teams ?? null}
              onStart={startTeamClock}
            />
          </>
        ) : (
          <>
            {settingsCard}
            <NewPlayerClock sessionId={sessionId} settings={settings} onStart={startPlayerClock} />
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
  const setAlert = (changes: Partial<TimerAlert>) =>
    onChange({ alert: { ...settings.alert, ...changes } });
  const { chess } = settings;
  const minutes = chess.baseSeconds / 60;
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <SegmentedControl<TimerMode>
        options={MODES}
        value={settings.mode}
        onChange={(mode) => onChange({ mode })}
        accessibilityLabel="Modo do timer"
        wrap
      />
      {settings.mode === 'chess' ? (
        <>
          <ThemedText type="smallBold">Ritmo (minutos | incremento em segundos)</ThemedText>
          <SegmentedControl<string>
            options={PRESETS}
            value={formatTimeControl(chess)}
            onChange={(value) => {
              const preset = CHESS_PRESETS.find((c) => formatTimeControl(c) === value);
              if (preset) onChange({ chess: preset });
            }}
            accessibilityLabel="Ritmo"
            wrap
          />
          <ThemedText type="smallBold">Tempo de cada lado</ThemedText>
          <Stepper
            value={minutes}
            min={MIN_CHESS_MINUTES}
            max={MAX_CHESS_MINUTES}
            step={1}
            onChange={(next) =>
              onChange({
                chess: {
                  ...chess,
                  baseSeconds: stepChessMinutes(minutes, next > minutes ? 1 : -1) * 60,
                },
              })
            }
            label="tempo de cada lado"
            format={(value) => `${value} min`}
          />
          <ThemedText type="smallBold">Incremento a cada lance</ThemedText>
          <Stepper
            value={chess.incrementSeconds}
            min={0}
            max={MAX_CHESS_INCREMENT}
            onChange={(incrementSeconds) => onChange({ chess: { ...chess, incrementSeconds } })}
            label="incremento"
            format={(value) => `${value} s`}
          />
        </>
      ) : (
        <>
          <ThemedText type="smallBold">
            {settings.mode === 'turn'
              ? 'Tempo de cada turno'
              : settings.mode === 'team'
                ? 'Tempo total de cada time'
                : 'Tempo total de cada jogador'}
          </ThemedText>
          <DurationStepper value={settings.seconds} onChange={(seconds) => onChange({ seconds })} />
        </>
      )}
      {(settings.mode === 'player' || settings.mode === 'team') && (
        <>
          <ThemedText type="smallBold">
            {settings.mode === 'team' ? 'Ordem dos times' : 'Ordem dos jogadores'}
          </ThemedText>
          <SegmentedControl<PlayerOrder>
            options={settings.mode === 'team' ? TEAM_ORDER : ORDER}
            value={settings.playerOrder}
            onChange={(playerOrder) => onChange({ playerOrder })}
            accessibilityLabel={
              settings.mode === 'team' ? 'Ordem dos times' : 'Ordem dos jogadores'
            }
          />
          <CheckboxRow
            label="Resetar o tempo ao passar a vez"
            checked={settings.resetOnPass}
            onChange={(resetOnPass) => onChange({ resetOnPass })}
          />
        </>
      )}
      <CheckboxRow
        label="Vibrar ao zerar"
        checked={settings.alert.vibrate}
        onChange={(vibrate) => setAlert({ vibrate })}
      />
      <CheckboxRow
        label="Bipe ao zerar"
        checked={settings.alert.sound}
        onChange={(sound) => setAlert({ sound })}
      />
    </View>
  );
}

function NewPlayerClock({
  sessionId,
  settings,
  onStart,
}: {
  sessionId: number;
  settings: TimerSettings;
  onStart: () => void;
}) {
  const db = useDatabase();
  const [count] = useState(() => sessionPlayersQuery(db, sessionId).all().length);
  if (count < 2) return <Notice text="O modo por jogador precisa de pelo menos 2 jogadores." />;
  const order =
    settings.playerOrder === 'shuffle' ? 'em ordem sorteada' : 'na ordem da tela Jogadores';
  const reset = settings.resetOnPass
    ? 'O tempo volta ao início a cada vez.'
    : 'O tempo que sobra fica para a próxima vez.';
  return (
    <>
      <Notice
        text={`Cada jogador tem ${formatSeconds(settings.seconds)}, ${order}. Toque em "Próximo" ao terminar a sua vez. ${reset}`}
      />
      <PrimaryButton label="Começar relógio" icon="play" onPress={onStart} />
    </>
  );
}

/**
 * RF-04.16: mostra os times do último sorteio antes de começar. Sem sorteio (ou com
 * menos de 2 times com jogadores), oferece "Sortear times", que volta para o Timer.
 */
function NewTeamClock({
  sessionId,
  settings,
  teams,
  onStart,
}: {
  sessionId: number;
  settings: TimerSettings;
  teams: readonly { playerId: number; name: string }[][] | null;
  onStart: () => void;
}) {
  const playerColors = usePlayerColors(sessionId);
  const drawTeams = () =>
    router.push({
      pathname: '/sessao/[id]/sortear',
      params: { id: String(sessionId), voltar: 'timer' },
    });
  if (!teams || countFilledTeams(teams) < 2) {
    return (
      <>
        <Notice text="O modo por time usa os times do último sorteio. Sorteie os times e volte para cá." />
        <PrimaryButton label="Sortear times" icon="shuffle-variant" onPress={drawTeams} />
      </>
    );
  }
  const order = settings.playerOrder === 'shuffle' ? 'em ordem sorteada' : 'na ordem dos times';
  const reset = settings.resetOnPass
    ? 'O tempo volta ao início a cada vez.'
    : 'O tempo que sobra fica para a próxima vez.';
  return (
    <>
      <Notice
        text={`Cada time tem ${formatSeconds(settings.seconds)}, ${order}. Toque em "Próximo" ao terminar a vez do time. ${reset}`}
      />
      <TeamList teams={teams} playerColors={playerColors} variant="compact" />
      <PrimaryButton label="Começar relógio" icon="play" onPress={onStart} />
      <PrimaryButton
        label="Sortear outros times"
        icon="shuffle-variant"
        variant="secondary"
        onPress={drawTeams}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
