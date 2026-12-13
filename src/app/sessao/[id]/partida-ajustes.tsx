import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { DurationStepper } from '@/components/duration-stepper';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import {
  endOf,
  endValueOf,
  ORDER_VIEW_OPTIONS,
  RoundAdjustmentOption,
} from '@/components/match-config-form';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { changeMatchSettings, matchByIdQuery } from '@/db/matches-repository';
import { getPreset } from '@/db/presets-repository';
import type { MatchSettingsChange } from '@/domain/match';
import type { MatchTimer } from '@/domain/timer';
import { DEFAULT_ORDER_VIEW, hasTurns, type OrderView } from '@/domain/turns';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useTheme } from '@/hooks/use-theme';

const DEFAULT_TIMER: MatchTimer = {
  seconds: 60,
  onExpire: 'alert',
  alert: { vibrate: true, sound: true },
};

/**
 * Mudar a configuração durante a partida (RF-10.5): exibição da ordem (RF-03.9),
 * tempo do timer, meta de vitória e ajustes ao fechar a rodada (RF-05.13).
 * Vale para a partida em andamento; salvar no preset é opcional.
 */
export default function MatchSettingsScreen() {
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
  const [orderView, setOrderView] = useState<OrderView>(config?.orderView ?? DEFAULT_ORDER_VIEW);
  const [adjustOnClose, setAdjustOnClose] = useState(!!config?.adjustOnClose);
  const [saveToPreset, setSaveToPreset] = useState(false);
  const [snapshot] = useState(() =>
    JSON.stringify({ timerOn, timer, endValue, orderView, adjustOnClose }),
  );
  const { dialog: leaveDialog, leave } = useConfirmLeave(
    JSON.stringify({ timerOn, timer, endValue, orderView, adjustOnClose }) !== snapshot ||
      saveToPreset,
  );

  if (!row || !config || !end || row.state.status !== 'playing') {
    return <NotFound message="Partida não encontrada." />;
  }

  const target = endValueOf({ endType: end.type, endValue });
  // Sem turno (RF-03.8) não há timer por turno.
  const turns = hasTurns(config.turnUnit);

  const save = () => {
    if (target === null) return;
    const change: MatchSettingsChange = {
      adjustOnClose,
      ...(turns ? { timer: timerOn ? timer : null, orderView } : {}),
      ...(end.type === 'manual' ? {} : { end: endOf(end.type, target) }),
    };
    changeMatchSettings(db, matchId, change, saveToPreset);
    leave(() => router.back());
  };

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {turns && (
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Ordem dos turnos</ThemedText>
              <SegmentedControl
                options={ORDER_VIEW_OPTIONS}
                value={orderView}
                onChange={setOrderView}
                accessibilityLabel="Mostrar a ordem"
                label="Mostrar a ordem"
              />
            </View>
          )}

          {turns && (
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
          )}

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">Placar</ThemedText>
            <RoundAdjustmentOption checked={adjustOnClose} onChange={setAdjustOnClose} />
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
                accessibilityLabel={
                  end.type === 'score' ? 'Pontos para acabar' : 'Número de rodadas'
                }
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
        </ScrollView>

        <ScreenFooter>
          <PrimaryButton
            label="Salvar"
            icon={ACTION_ICONS.salvar}
            disabled={target === null}
            onPress={save}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>
      {leaveDialog}
    </ThemedView>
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
