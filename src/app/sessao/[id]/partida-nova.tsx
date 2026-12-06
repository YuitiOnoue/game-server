import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import {
  configFromForm,
  endValueOf,
  formFromConfig,
  MatchConfigForm,
  type MatchForm,
} from '@/components/match-config-form';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { applyMatchAction, MatchError, startMatch } from '@/db/matches-repository';
import { listPresets } from '@/db/presets-repository';
import { players as playersTable, presets as presetsTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { matchSetupErrorMessage, needsTeams } from '@/domain/match';
import { AVULSA_MATCH_CONFIG, MAX_PRESET_NAME } from '@/domain/preset';
import { hasTurns } from '@/domain/turns';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

/** Valor da opção "Avulsa" na escolha de preset. */
const CUSTOM = 0;

/**
 * Configurar e iniciar uma partida (RF-01.3, RF-03, RF-05): a partir de um preset
 * ou com uma configuração avulsa (RF-10.4).
 */
export default function NewMatchScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const presetList = useDbQuery(() => listPresets(db), [presetsTable]);
  const lastDraw = useLastDraw(db, sessionId);
  const teams = (lastDraw?.teams ?? [])
    .map((team) => team.map((m) => m.playerId))
    .filter((team) => team.length > 0);
  const hasTeams = teams.length >= 2;

  const [presetId, setPresetId] = useState(CUSTOM);
  const [gameName, setGameName] = useState('');
  const [form, setForm] = useState<MatchForm>(() => formFromConfig(AVULSA_MATCH_CONFIG, 'list'));
  const [error, setError] = useState<string | null>(null);

  const choosePreset = (value: number) => {
    setPresetId(value);
    setError(null);
    const preset = presetList.find((p) => p.id === value);
    if (!preset) {
      // Voltar para Avulsa recomeça da configuração avulsa (RF-10.4).
      setGameName('');
      setForm(formFromConfig(AVULSA_MATCH_CONFIG, 'list'));
      return;
    }
    setGameName(preset.name);
    setForm(formFromConfig(preset.config.match, preset.config.order));
  };

  const endValid = endValueOf(form) !== null;
  const config = configFromForm(form);
  const blockedByTeams = needsTeams(config) && !hasTeams;

  const start = () => {
    try {
      const matchId = startMatch(
        db,
        sessionId,
        {
          config,
          players: players.map((p) => p.id),
          teams: needsTeams(config) ? teams : [],
        },
        { gameName, presetId: presetId === CUSTOM ? null : presetId },
      );
      // Ordem via sorteio (RF-03.4). Fica no desfazer, como os demais sorteios (RF-11.1).
      if (form.order === 'shuffle' && hasTurns(config.turnUnit)) {
        applyMatchAction(db, matchId, { type: 'shuffleOrder', random: Math.random });
      }
      router.replace({
        pathname: '/sessao/[id]/partida',
        params: { id: String(sessionId), matchId: String(matchId) },
      });
    } catch (e) {
      if (e instanceof MatchError) {
        setError(
          e.code === 'alreadyPlaying'
            ? 'Já existe uma partida em andamento nesta sessão.'
            : matchSetupErrorMessage[e.code],
        );
        return;
      }
      throw e;
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset]}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Jogo</ThemedText>
          <SegmentedControl
            options={[
              { value: CUSTOM, label: 'Avulsa' },
              // Só os presets marcados para aparecer aqui (RF-10.8).
              ...presetList.filter((p) => !p.hidden).map((p) => ({ value: p.id, label: p.name })),
            ]}
            value={presetId}
            onChange={choosePreset}
            accessibilityLabel="Preset"
            label="Começar de"
            wrap
          />
          <FieldLabel>Nome no ranking</FieldLabel>
          <TextField
            value={gameName}
            onChangeText={setGameName}
            maxLength={MAX_PRESET_NAME}
            placeholder="Nome do jogo (opcional)"
            accessibilityLabel="Nome do jogo"
          />
          <ThemedText type="small" themeColor="textSecondary">
            Cada nome tem seu próprio ranking na sessão. Ajustes feitos aqui valem só para esta
            partida.
          </ThemedText>
        </View>

        <MatchConfigForm value={form} onChange={setForm} />

        {/* RF-03.7: atalho para sortear os times sem perder a configuração. */}
        {blockedByTeams && (
          <>
            <ThemedText themeColor="danger">{matchSetupErrorMessage.needsTeams}</ThemedText>
            {players.length >= 2 && (
              <PrimaryButton
                label="Sortear times"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/sessao/[id]/sortear',
                    params: { id: String(sessionId), voltar: 'partida' },
                  })
                }
              />
            )}
          </>
        )}
        {error && <ThemedText themeColor="danger">{error}</ThemedText>}

        <PrimaryButton
          label="Começar partida"
          disabled={blockedByTeams || !endValid || players.length === 0}
          onPress={start}
        />
      </ScrollView>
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
