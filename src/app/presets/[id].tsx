import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FodinhaConfigFields } from '@/components/fodinha-config-fields';
import { useWordCategories } from '@/components/category-picker';
import { ImpostorConfigFields } from '@/components/impostor/config-fields';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { RulesCard } from '@/components/rules-card';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  configFromForm,
  formError,
  formFromConfig,
  matchFormSnapshot,
  type MatchForm,
} from '@/domain/match-form';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  createPreset,
  deletePreset,
  duplicatePreset,
  getPreset,
  updatePreset,
} from '@/db/presets-repository';
import {
  maxPresetImpostors,
  MIN_PARTICIPANTS_FOR_TWO_IN_SINGLE,
  minPlayersForPreset,
  normalizePresetImpostorConfig,
  type ImpostorPresetConfig,
} from '@/domain/impostor';
import {
  DEFAULT_FODINHA_PRESET,
  DEFAULT_PRESET_CONFIG,
  defaultImpostorPresetConfig,
  MAX_PRESET_NAME,
  presetKindOf,
  presetNameErrorMessage,
  type PresetConfig,
  type PresetKind,
} from '@/domain/preset';
import { MAX_WEIGHT, type RankingWeights } from '@/domain/ranking';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useTheme } from '@/hooks/use-theme';

const WEIGHT_LABELS: { key: keyof RankingWeights; label: string }[] = [
  { key: 'wins', label: 'Vitórias' },
  { key: 'position', label: 'Posição final' },
  { key: 'points', label: 'Pontos' },
];

const KINDS: SegmentOption<PresetKind>[] = [
  { value: 'match', label: 'Partida livre' },
  { value: 'impostor', label: 'Impostor' },
  { value: 'fodinha', label: 'Fodinha' },
];

/**
 * Criar ou editar um preset (RF-10.1, RF-10.2, RF-10.3), de partida com placar,
 * Impostor ou Fodinha (RF-10.9). `id` = "novo" cria um.
 */
export default function PresetEditorScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'novo';
  const presetId = Number(id);

  const [initial] = useState(() => (isNew ? null : getPreset(db, presetId)));
  const base = initial?.config ?? DEFAULT_PRESET_CONFIG;
  const [name, setName] = useState(initial?.name ?? '');
  const [form, setForm] = useState<MatchForm>(() => formFromConfig(base.match, base.order));
  const [rulesOpen, setRulesOpen] = useState(false);
  const [weights, setWeights] = useState<RankingWeights>(base.weights);
  // RF-10.9: o tipo só é escolhido ao criar; depois fica fixo.
  const [kind, setKind] = useState<PresetKind>(presetKindOf(base));
  const [impostor, setImpostor] = useState<ImpostorPresetConfig>(() =>
    normalizePresetImpostorConfig(base.impostor ?? defaultImpostorPresetConfig().impostor),
  );
  const [fodinha, setFodinha] = useState(base.fodinha ?? DEFAULT_FODINHA_PRESET);
  const categories = useWordCategories({ requireHint: impostor.impostorGetsHint });
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const editing = () =>
    JSON.stringify(
      kind === 'fodinha'
        ? { name, kind, fodinha }
        : kind === 'impostor'
          ? { name, kind, impostor }
          : { name, kind, form: matchFormSnapshot(form), weights },
    );
  const [snapshot] = useState(editing);
  const { dialog: leaveDialog, leave } = useConfirmLeave(editing() !== snapshot);

  if (!isNew && !initial) {
    return <NotFound message="Preset não encontrado." />;
  }

  const endValid = kind !== 'match' || !formError(form);

  const save = () => {
    const config: PresetConfig =
      kind === 'fodinha'
        ? { ...DEFAULT_PRESET_CONFIG, fodinha }
        : kind === 'impostor'
          ? { ...DEFAULT_PRESET_CONFIG, impostor }
          : { match: configFromForm(form), order: form.order, weights };
    const result = isNew
      ? createPreset(db, name, config)
      : updatePreset(db, presetId, name, config);
    if (!result.ok) return setError(presetNameErrorMessage[result.error]);
    leave(() => router.back());
  };

  const duplicate = () => {
    const copy = duplicatePreset(db, presetId);
    if (copy !== null) router.replace({ pathname: '/presets/[id]', params: { id: String(copy) } });
  };

  const remove = () => {
    setConfirmDelete(false);
    deletePreset(db, presetId);
    leave(() => router.back());
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: isNew ? 'Novo preset' : 'Editar preset' }} />
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">Nome do jogo</ThemedText>
            <TextField
              value={name}
              onChangeText={(text) => {
                setError(null);
                setName(text);
              }}
              maxLength={MAX_PRESET_NAME}
              accessibilityLabel="Nome do jogo"
              invalid={error !== null}
            />
          </View>

          {isNew && (
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Tipo</ThemedText>
              <SegmentedControl
                wrap
                options={KINDS}
                value={kind}
                onChange={setKind}
                accessibilityLabel="Tipo do preset"
              />
              <ThemedText type="small" themeColor="textSecondary">
                {kind === 'fodinha'
                  ? 'Guarda as vidas iniciais e o modo de contabilização. Aparece a partir de 2 jogadores.'
                  : kind === 'impostor'
                    ? 'Guarda a configuração do Impostor para começar mais rápido, como no Local secreto.'
                    : 'Guarda os componentes e as regras da mesa.'}
              </ThemedText>
            </View>
          )}

          {kind === 'fodinha' ? (
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <FodinhaConfigFields value={fodinha} onChange={setFodinha} />
            </View>
          ) : kind === 'impostor' ? (
            <>
              <ImpostorConfigFields
                config={impostor}
                onChange={(patch) => setImpostor((c) => ({ ...c, ...patch }))}
                categories={categories}
                maxImpostors={maxPresetImpostors(impostor.length)}
                master={
                  <ThemedText type="small" themeColor="textSecondary">
                    O mestre é escolhido ao começar a partida.
                  </ThemedText>
                }
                players={
                  <ThemedText type="small" themeColor="textSecondary">
                    Em segredo, cada um escreve uma palavra e uma dica. Quem escreveu a palavra
                    sorteada não será o impostor.
                  </ThemedText>
                }
              />
              <ThemedText type="small" themeColor="textSecondary">
                {`Pode ser jogado a partir de ${minPlayersForPreset(impostor)} jogadores.`}
                {impostor.impostorCount > 1 && impostor.length === 'single'
                  ? ` Na rodada única, 2 impostores só com ${MIN_PARTICIPANTS_FOR_TWO_IN_SINGLE} ou mais jogadores.`
                  : ''}
                {' O número de impostores se ajusta aos jogadores ao começar.'}
              </ThemedText>
            </>
          ) : (
            <>
              <RulesCard
                value={form}
                onChange={setForm}
                open={rulesOpen}
                onOpenChange={setRulesOpen}
              />

              {/* Pesos do modo ranqueado (RF-02.3.1). */}
              {form.table?.score !== false && (
                <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText type="smallBold">Pesos do ranking</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Defina o peso de cada critério para equilibrar os times no sorteio ranqueado
                    deste jogo.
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
              )}
            </>
          )}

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

        <ScreenFooter>
          {error && (
            <ThemedText type="small" themeColor="danger" accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <PrimaryButton
            icon={isNew ? ACTION_ICONS.criar : ACTION_ICONS.salvar}
            label={isNew ? 'Criar preset' : 'Salvar'}
            disabled={!endValid || (!isNew && editing() === snapshot)}
            onPress={save}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>

      <ConfirmDialog
        visible={confirmDelete}
        title={`Excluir ${initial?.name ?? 'preset'}?`}
        message="As partidas já jogadas com ele continuam no histórico da sessão."
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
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
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
});
