import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { DurationStepper } from '@/components/duration-stepper';
import { endOf, endValueOf } from '@/components/match-config-form';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { changeMatchSettings, matchByIdQuery } from '@/db/matches-repository';
import { getPreset } from '@/db/presets-repository';
import type { MatchSettingsChange } from '@/domain/match';
import type { MatchTimer } from '@/domain/timer';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

const DEFAULT_TIMER: MatchTimer = {
  seconds: 60,
  onExpire: 'alert',
  alert: { vibrate: true, sound: true },
};

/**
 * Mudar a configuração durante a partida (RF-10.5): tempo do timer e meta de vitória.
 * Vale para a partida em andamento; salvar no preset é opcional.
 */
export default function MatchSettingsScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { matchId: rawMatchId } = useLocalSearchParams<{ id: string; matchId: string }>();
  const matchId = Number(rawMatchId);

  const [row] = useState(() => matchByIdQuery(db, matchId).get() ?? null);
  const [preset] = useState(() => (row?.presetId != null ? getPreset(db, row.presetId) : null));
  const config = row?.state.config;
  const end = config?.scoring.win.end;
  const [timerOn, setTimerOn] = useState(!!config?.timer);
  const [timer, setTimer] = useState<MatchTimer>(config?.timer ?? DEFAULT_TIMER);
  const [endValue, setEndValue] = useState(
    end?.type === 'score' ? String(end.target) : end?.type === 'rounds' ? String(end.count) : '',
  );
  const [saveToPreset, setSaveToPreset] = useState(false);

  if (!row || !config || !end || row.state.status !== 'playing') {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Partida não encontrada.</ThemedText>
      </ThemedView>
    );
  }

  const target = endValueOf({ endType: end.type, endValue });

  const save = () => {
    if (target === null) return;
    const change: MatchSettingsChange = {
      timer: timerOn ? timer : null,
      ...(end.type === 'manual' ? {} : { end: endOf(end.type, target) }),
    };
    changeMatchSettings(db, matchId, change, saveToPreset);
    router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset]}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Timer por turno</ThemedText>
          <CheckboxRow label="Usar timer por turno" checked={timerOn} onChange={setTimerOn} />
          {timerOn && (
            <DurationStepper
              value={timer.seconds}
              onChange={(seconds) => setTimer((t) => ({ ...t, seconds }))}
              label="tempo de cada turno"
            />
          )}
        </View>

        {end.type !== 'manual' && (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">
              {end.type === 'score' ? 'Pontos para acabar' : 'Número de rodadas'}
            </ThemedText>
            <TextField
              value={endValue}
              onChangeText={(text) => setEndValue(text.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={4}
              invalid={target === null}
              accessibilityLabel={end.type === 'score' ? 'Pontos para acabar' : 'Número de rodadas'}
            />
          </View>
        )}

        {preset && (
          <CheckboxRow
            label={`Salvar também no preset ${preset.name}`}
            checked={saveToPreset}
            onChange={setSaveToPreset}
          />
        )}

        <PrimaryButton label="Salvar" disabled={target === null} onPress={save} />
        <PrimaryButton label="Cancelar" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
});
