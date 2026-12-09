import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import {
  configFromForm,
  endValueOf,
  formFromConfig,
  MatchConfigForm,
  type MatchForm,
} from '@/components/match-config-form';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  createPreset,
  deletePreset,
  duplicatePreset,
  getPreset,
  updatePreset,
} from '@/db/presets-repository';
import { DEFAULT_PRESET_CONFIG, MAX_PRESET_NAME, presetNameErrorMessage } from '@/domain/preset';
import { MAX_WEIGHT, type RankingWeights } from '@/domain/ranking';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

const WEIGHT_LABELS: { key: keyof RankingWeights; label: string }[] = [
  { key: 'wins', label: 'Vitórias' },
  { key: 'position', label: 'Posição final' },
  { key: 'points', label: 'Pontos' },
];

/** Criar ou editar um preset (RF-10.1, RF-10.2, RF-10.3). `id` = "novo" cria um. */
export default function PresetEditorScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'novo';
  const presetId = Number(id);

  const [initial] = useState(() => (isNew ? null : getPreset(db, presetId)));
  const base = initial?.config ?? DEFAULT_PRESET_CONFIG;
  const [name, setName] = useState(initial?.name ?? '');
  const [form, setForm] = useState<MatchForm>(() => formFromConfig(base.match, base.order));
  const [weights, setWeights] = useState<RankingWeights>(base.weights);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!isNew && !initial) {
    return <NotFound message="Preset não encontrado." />;
  }

  const endValid = endValueOf(form) !== null;

  const save = () => {
    const config = { match: configFromForm(form), order: form.order, weights };
    const result = isNew
      ? createPreset(db, name, config)
      : updatePreset(db, presetId, name, config);
    if (!result.ok) return setError(presetNameErrorMessage[result.error]);
    router.back();
  };

  const duplicate = () => {
    const copy = duplicatePreset(db, presetId);
    if (copy !== null) router.replace({ pathname: '/presets/[id]', params: { id: String(copy) } });
  };

  const remove = () => {
    setConfirmDelete(false);
    deletePreset(db, presetId);
    router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: isNew ? 'Novo preset' : 'Editar preset' }} />
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset]}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Nome do jogo</ThemedText>
          <TextField
            value={name}
            onChangeText={(text) => {
              setError(null);
              setName(text);
            }}
            maxLength={MAX_PRESET_NAME}
            placeholder="Ex.: Truco"
            accessibilityLabel="Nome do jogo"
            invalid={error !== null}
          />
        </View>

        <MatchConfigForm value={form} onChange={setForm} />

        {/* Pesos do modo ranqueado (RF-02.3.1). */}
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Pesos do ranking</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Quanto cada critério conta na força dos jogadores ao sortear times ranqueados neste
            jogo.
          </ThemedText>
          {WEIGHT_LABELS.map(({ key, label }) => (
            <View key={key} style={styles.weightRow}>
              <ThemedText style={styles.grow}>{label}</ThemedText>
              <Stepper
                value={weights[key]}
                min={0}
                max={MAX_WEIGHT}
                onChange={(value) => setWeights((w) => ({ ...w, [key]: value }))}
                label={`peso de ${label.toLowerCase()}`}
              />
            </View>
          ))}
        </View>

        {error && (
          <ThemedText themeColor="danger" accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        <PrimaryButton
          icon={ACTION_ICONS.salvar}
          label="Salvar"
          disabled={!endValid}
          onPress={save}
        />
        {!isNew && (
          <>
            <PrimaryButton
              icon={ACTION_ICONS.qrCode}
              label="Compartilhar por QR code"
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/presets/qr', params: { id: String(presetId) } })
              }
            />
            <PrimaryButton
              icon={ACTION_ICONS.duplicar}
              label="Duplicar"
              variant="secondary"
              onPress={duplicate}
            />
            <PrimaryButton
              icon={ACTION_ICONS.excluir}
              label="Excluir"
              variant="danger"
              onPress={() => setConfirmDelete(true)}
            />
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmDelete}
        title={`Excluir ${initial?.name ?? 'preset'}?`}
        message="As partidas já jogadas com ele continuam no histórico da sessão."
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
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
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
});
