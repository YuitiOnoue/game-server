import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { FodinhaConfigFields } from '@/components/fodinha-config-fields';
import { ImpostorSetup } from '@/components/impostor/setup';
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
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { fodinhaGameQuery, startFodinha } from '@/db/fodinha-repository';
import {
  activeMatchesQuery,
  applyMatchAction,
  MatchError,
  startMatch,
} from '@/db/matches-repository';
import { createPreset, listPresets, updatePreset, hiddenGames } from '@/db/presets-repository';
import {
  appSettings,
  fodinhaGames,
  matches,
  players as playersTable,
  presets as presetsTable,
} from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { activeMatchLabel, continueLabel, findSameGame } from '@/domain/active-matches';
import { matchSetupErrorMessage, needsTeams } from '@/domain/match';
import {
  CUSTOM,
  IMPOSTOR,
  FODINHA,
  gameOptions,
  DEFAULT_FODINHA_PRESET,
  DEFAULT_PRESET_CONFIG,
  FREE_MATCH_CONFIG,
  MAX_PRESET_NAME,
  presetNameErrorMessage,
  sameMatchConfig,
} from '@/domain/preset';
import { hasTurns } from '@/domain/turns';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

/**
 * Configurar e iniciar uma partida (RF-01.3, RF-03, RF-05): a partir de um preset
 * ou como partida livre (RF-10.4).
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
  const activeMatches = useDbQuery(
    () => activeMatchesQuery(db, sessionId).all(),
    [matches],
    sessionId,
  );
  const activeFodinha = useDbQuery(
    () => fodinhaGameQuery(db, sessionId).get() ?? null,
    [fodinhaGames],
    sessionId,
  );
  // RF-10.8: a primeira opção depende da visibilidade e dos jogadores nesta sessão.
  const hidden = useDbQuery(() => hiddenGames(db), [appSettings]);
  const options = gameOptions(presetList, hidden, players.length, !!activeFodinha);
  const initialId = options[0]?.value;
  const initialPreset = presetList.find((p) => p.id === initialId);
  const [fodinha, setFodinha] = useState(initialPreset?.config.fodinha ?? DEFAULT_FODINHA_PRESET);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const lastDraw = useLastDraw(db, sessionId);
  const teams = (lastDraw?.teams ?? [])
    .map((team) => team.map((m) => m.playerId))
    .filter((team) => team.length > 0);
  const hasTeams = teams.length >= 2;

  const [presetId, setPresetId] = useState(initialId);
  const [gameName, setGameName] = useState(initialPreset?.name ?? '');
  const [form, setForm] = useState<MatchForm>(() =>
    formFromConfig(
      initialPreset?.config.match ?? FREE_MATCH_CONFIG,
      initialPreset?.config.order ?? 'list',
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);

  const choosePreset = (value: number) => {
    setPresetId(value);
    setError(null);
    setPresetNotice(null);
    const preset = presetList.find((p) => p.id === value);
    if (value === FODINHA || preset?.config.fodinha) {
      setFodinha(preset?.config.fodinha ?? DEFAULT_FODINHA_PRESET);
      return;
    }
    if (value === IMPOSTOR) return;
    // Preset do Impostor (RF-10.9): a configuração vai para o ImpostorSetup.
    if (preset?.config.impostor) return;
    if (!preset) {
      // Voltar para Partida livre recomeça da configuração dela (RF-10.4).
      setGameName('');
      setForm(formFromConfig(FREE_MATCH_CONFIG, 'list'));
      return;
    }
    setGameName(preset.name);
    setForm(formFromConfig(preset.config.match, preset.config.order));
  };

  // RF-10.9: preset do Impostor escolhido (ex.: Local secreto, LOC-09).
  const impostorPreset = presetList.find((p) => p.id === presetId && p.config.impostor);
  const fodinhaPreset = presetList.find((p) => p.id === presetId && p.config.fodinha);
  const isFodinha = presetId === FODINHA || !!fodinhaPreset;
  const savedFodinha = fodinhaPreset?.config.fodinha;
  const fodinhaChanged =
    savedFodinha &&
    (savedFodinha.initialLives !== fodinha.initialLives || savedFodinha.mode !== fodinha.mode);
  const endValid = endValueOf(form) !== null;
  const config = configFromForm(form);
  const blockedByTeams = needsTeams(config) && !hasTeams;
  // Uma partida em andamento por jogo (RF-01.3): o mesmo jogo continua a que já existe.
  const sameGameMatch = findSameGame(activeMatches, gameName);

  const continueExisting = (matchId: number) =>
    router.replace({
      pathname: '/sessao/[id]/partida',
      params: { id: String(sessionId), matchId: String(matchId) },
    });

  /**
   * RF-10.10: guarda a configuração da Partida livre como um preset novo, com o nome
   * do jogo, e passa a partida a vir dele.
   */
  const saveAsPreset = () => {
    if (draftName === null) return;
    const result = createPreset(db, draftName, {
      ...DEFAULT_PRESET_CONFIG,
      match: config,
      order: form.order,
    });
    if (!result.ok) {
      setNameError(
        result.error === 'empty'
          ? 'Escreva o nome do jogo para salvar o preset.'
          : presetNameErrorMessage[result.error],
      );
      return;
    }
    setError(null);
    setPresetId(result.id);
    setDraftName(null);
    const name = draftName.trim().replace(/\s+/g, ' ');
    setGameName(name);
    setPresetNotice(`Preset "${name}" salvo. Ele fica em Presets, na aba Ferramentas.`);
  };

  // RF-10.11: preset de placar escolhido e mudado aqui pode receber as mudanças.
  const matchPreset = presetList.find(
    (p) => p.id === presetId && !p.config.impostor && !p.config.fodinha,
  );
  const presetChanged =
    !!matchPreset &&
    (form.order !== matchPreset.config.order ||
      !sameMatchConfig(
        configFromForm(formFromConfig(matchPreset.config.match, matchPreset.config.order)),
        config,
      ));

  const saveToPreset = () => {
    if (!matchPreset) return;
    updatePreset(db, matchPreset.id, matchPreset.name, {
      ...matchPreset.config,
      match: config,
      order: form.order,
    });
    setPresetNotice(`Preset "${matchPreset.name}" atualizado.`);
  };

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
            ? `Já existe uma partida de ${activeMatchLabel(gameName)} em andamento nesta sessão.`
            : matchSetupErrorMessage[e.code],
        );
        return;
      }
      throw e;
    }
  };

  if (!options.length)
    return (
      <ThemedView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText>
            Nenhum jogo visível para estes jogadores. Escolha quais jogos mostrar em Presets.
          </ThemedText>
          <PrimaryButton label="Abrir Presets" onPress={() => router.replace('/presets')} />
        </ScrollView>
      </ThemedView>
    );

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset]}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Jogo</ThemedText>
          <SegmentedControl
            options={options}
            value={presetId}
            onChange={choosePreset}
            accessibilityLabel="Preset"
            label="Começar de"
            wrap
          />
          {isFodinha ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                O caderninho do mestre: vidas e apostas de cada jogador, a soma das apostas e as
                rodadas fechadas. As vidas podem ser descontadas automaticamente ao fechar a rodada.
                As demais regras ficam com a mesa, e a Fodinha não entra no placar nem no ranking.
              </ThemedText>
              {activeFodinha ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Já tem uma Fodinha em andamento nesta sessão.
                </ThemedText>
              ) : (
                <FodinhaConfigFields value={fodinha} onChange={setFodinha} />
              )}
            </>
          ) : impostorPreset ? (
            <ThemedText type="small" themeColor="textSecondary">
              Preset do Impostor: a configuração abaixo vem do preset. O que mudar aqui vale só para
              esta partida, a não ser que você toque em &quot;Salvar no preset&quot;. Os pontos são
              os do Impostor.
            </ThemedText>
          ) : presetId === IMPOSTOR ? (
            <ThemedText type="small" themeColor="textSecondary">
              Todos recebem a mesma palavra secreta, menos o impostor. Cada um dá uma dica em voz
              alta, o grupo discute e vota em quem acha que é o impostor. O Impostor tem pontos
              próprios e não entra no ranking.
            </ThemedText>
          ) : (
            <>
              <FieldLabel>Nome da partida</FieldLabel>
              <TextField
                value={gameName}
                onChangeText={setGameName}
                maxLength={MAX_PRESET_NAME}
                placeholder="Nome do jogo (opcional)"
                accessibilityLabel="Nome do jogo"
              />
              <ThemedText type="small" themeColor="textSecondary">
                Cada nome tem seu próprio ranking na sessão. Ajustes feitos aqui valem só para esta
                partida, a não ser que você toque em &quot;Salvar no preset&quot;.
              </ThemedText>
            </>
          )}
        </View>

        {isFodinha ? (
          <>
            {presetNotice && <ThemedText accessibilityRole="alert">{presetNotice}</ThemedText>}
            {fodinhaPreset && fodinhaChanged && !activeFodinha && (
              <PrimaryButton
                label="Salvar no preset"
                icon={ACTION_ICONS.salvar}
                variant="secondary"
                onPress={() => {
                  updatePreset(db, fodinhaPreset.id, fodinhaPreset.name, {
                    ...fodinhaPreset.config,
                    fodinha,
                  });
                  setPresetNotice(`Preset "${fodinhaPreset.name}" atualizado.`);
                }}
              />
            )}
            <PrimaryButton
              label={
                activeFodinha
                  ? 'Continuar Fodinha'
                  : 'Começar ' + (fodinhaPreset?.name ?? 'Fodinha')
              }
              icon="play-circle-outline"
              onPress={() => {
                startFodinha(db, sessionId, fodinha.initialLives, fodinha.mode);
                router.replace({
                  pathname: '/sessao/[id]/fodinha',
                  params: { id: String(sessionId) },
                });
              }}
            />
          </>
        ) : presetId === IMPOSTOR || impostorPreset?.config.impostor ? (
          <>
            {/* IMP-01.8: configura e começa o Impostor aqui mesmo; RF-10.9 preenche com o preset. */}
            {impostorPreset?.config.impostor ? (
              <ImpostorSetup
                key={`preset-${impostorPreset.id}`}
                sessionId={sessionId}
                preset={impostorPreset.config.impostor}
                startLabel={`Começar ${impostorPreset.name}`}
                onSaveToPreset={(impostor) => {
                  updatePreset(db, impostorPreset.id, impostorPreset.name, {
                    ...impostorPreset.config,
                    impostor,
                  });
                  setPresetNotice(`Preset "${impostorPreset.name}" atualizado.`);
                }}
                notice={presetNotice}
              />
            ) : (
              <ImpostorSetup key="impostor" sessionId={sessionId} />
            )}
            <PrimaryButton
              label="Placar do Impostor"
              icon="trophy-outline"
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/impostor',
                  params: { id: String(sessionId) },
                })
              }
            />
          </>
        ) : (
          <>
            <MatchConfigForm value={form} onChange={setForm} />

            {/* RF-03.7: atalho para sortear os times sem perder a configuração. */}
            {blockedByTeams && (
              <>
                <ThemedText themeColor="danger">{matchSetupErrorMessage.needsTeams}</ThemedText>
                {players.length >= 2 && (
                  <PrimaryButton
                    label="Sortear times"
                    icon="shuffle-variant"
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
            {presetNotice && (
              <ThemedText themeColor="textSecondary" accessibilityRole="alert">
                {presetNotice}
              </ThemedText>
            )}
            {/* RF-10.11: só aparece se a configuração mudou em relação ao preset. */}
            {presetChanged && (
              <PrimaryButton
                label="Salvar no preset"
                icon={ACTION_ICONS.salvar}
                variant="secondary"
                disabled={!endValid}
                onPress={saveToPreset}
              />
            )}

            {/* RF-10.10: salvar a Partida livre como preset antes de começar. */}
            {presetId === CUSTOM && (
              <PrimaryButton
                label="Salvar como preset"
                icon={ACTION_ICONS.salvar}
                variant="secondary"
                disabled={!endValid}
                onPress={() => {
                  setNameError(null);
                  setDraftName(gameName);
                }}
              />
            )}

            {sameGameMatch ? (
              <>
                <ThemedText themeColor="textSecondary">
                  {`Já tem uma partida de ${activeMatchLabel(gameName)} em andamento. Encerre-a para começar outra, ou mude o nome do jogo.`}
                </ThemedText>
                <PrimaryButton
                  label={continueLabel(sameGameMatch.gameName)}
                  icon="play-circle-outline"
                  onPress={() => continueExisting(sameGameMatch.id)}
                />
              </>
            ) : (
              <PrimaryButton
                label="Começar partida"
                icon="play-circle-outline"
                disabled={blockedByTeams || !endValid || players.length === 0}
                onPress={start}
              />
            )}
          </>
        )}
      </ScrollView>
      <ConfirmDialog
        visible={draftName !== null}
        title="Salvar como preset"
        confirmLabel="Criar preset"
        onConfirm={saveAsPreset}
        onCancel={() => setDraftName(null)}>
        <FieldLabel>Nome do preset</FieldLabel>
        <TextField
          accessibilityLabel="Nome do preset"
          value={draftName ?? ''}
          invalid={!!nameError}
          maxLength={MAX_PRESET_NAME}
          onChangeText={(text) => {
            setNameError(null);
            setDraftName(text);
          }}
        />
        {nameError && (
          <ThemedText themeColor="danger" accessibilityRole="alert">
            {nameError}
          </ThemedText>
        )}
      </ConfirmDialog>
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
