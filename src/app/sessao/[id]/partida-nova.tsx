import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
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
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { fodinhaGameQuery, startFodinha } from '@/db/fodinha-repository';
import {
  activeMatchesQuery,
  applyMatchAction,
  MatchError,
  startMatch,
} from '@/db/matches-repository';
import { listPresets } from '@/db/presets-repository';
import {
  fodinhaGames,
  matches,
  players as playersTable,
  presets as presetsTable,
} from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { activeMatchLabel, continueLabel, findSameGame } from '@/domain/active-matches';
import {
  canOfferFodinha,
  DEFAULT_FODINHA_LIVES,
  MAX_FODINHA_LIVES,
  MIN_FODINHA_LIVES,
} from '@/domain/fodinha';
import { canOfferImpostor, canOfferSecretPlace, SECRET_PLACE_PRESET } from '@/domain/impostor';
import { matchSetupErrorMessage, needsTeams } from '@/domain/match';
import { FREE_MATCH_CONFIG, MAX_PRESET_NAME } from '@/domain/preset';
import { hasTurns } from '@/domain/turns';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

/** Valor da opção "Partida livre" na escolha de preset. */
const CUSTOM = 0;
/** Valor da opção do jogo pronto Impostor (IMP-01.8): não é preset nem partida de placar. */
const IMPOSTOR = -1;
/** Valor da opção do jogo pronto Fodinha (FOD-01.1): também não é partida de placar. */
const FODINHA = -2;
/** Valor do atalho Local secreto (LOC-09): o Impostor com lugares, sem dica e com a lista. */
const SECRET_PLACE = -3;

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
  const [fodinhaLives, setFodinhaLives] = useState(DEFAULT_FODINHA_LIVES);
  const lastDraw = useLastDraw(db, sessionId);
  const teams = (lastDraw?.teams ?? [])
    .map((team) => team.map((m) => m.playerId))
    .filter((team) => team.length > 0);
  const hasTeams = teams.length >= 2;

  const [presetId, setPresetId] = useState(CUSTOM);
  const [gameName, setGameName] = useState('');
  const [form, setForm] = useState<MatchForm>(() => formFromConfig(FREE_MATCH_CONFIG, 'list'));
  const [error, setError] = useState<string | null>(null);

  const choosePreset = (value: number) => {
    setPresetId(value);
    setError(null);
    if (value === IMPOSTOR || value === FODINHA || value === SECRET_PLACE) return;
    const preset = presetList.find((p) => p.id === value);
    if (!preset) {
      // Voltar para Partida livre recomeça da configuração dela (RF-10.4).
      setGameName('');
      setForm(formFromConfig(FREE_MATCH_CONFIG, 'list'));
      return;
    }
    setGameName(preset.name);
    setForm(formFromConfig(preset.config.match, preset.config.order));
  };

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

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset]}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Jogo</ThemedText>
          <SegmentedControl
            options={[
              { value: CUSTOM, label: 'Partida livre' },
              // Só os presets marcados para aparecer aqui (RF-10.8).
              ...presetList.filter((p) => !p.hidden).map((p) => ({ value: p.id, label: p.name })),
              // Jogo pronto Impostor (IMP-01.8): a partir de 3 jogadores.
              ...(canOfferImpostor(players.length) ? [{ value: IMPOSTOR, label: 'Impostor' }] : []),
              // Atalho Local secreto (LOC-09): a partir de 4 jogadores.
              ...(canOfferSecretPlace(players.length)
                ? [{ value: SECRET_PLACE, label: 'Local secreto' }]
                : []),
              // Jogo pronto Fodinha (FOD-01.1): a partir de 2 jogadores.
              ...(canOfferFodinha(players.length) ? [{ value: FODINHA, label: 'Fodinha' }] : []),
            ]}
            value={presetId}
            onChange={choosePreset}
            accessibilityLabel="Preset"
            label="Começar de"
            wrap
          />
          {presetId === FODINHA ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                O caderninho do mestre: vidas e apostas de cada jogador, a soma das apostas e as
                rodadas fechadas. As regras ficam com a mesa, e a Fodinha não entra no placar nem no
                ranking.
              </ThemedText>
              {activeFodinha ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Já tem uma Fodinha em andamento nesta sessão.
                </ThemedText>
              ) : (
                <>
                  <FieldLabel>Vidas iniciais</FieldLabel>
                  <Stepper
                    value={fodinhaLives}
                    min={MIN_FODINHA_LIVES}
                    max={MAX_FODINHA_LIVES}
                    label="vidas iniciais"
                    onChange={setFodinhaLives}
                  />
                </>
              )}
            </>
          ) : presetId === SECRET_PLACE ? (
            <ThemedText type="small" themeColor="textSecondary">
              O Impostor com um lugar: todos recebem o mesmo lugar, menos o impostor (o espião), que
              não ganha dica. Perguntas e respostas revelam quem não sabe onde está. A configuração
              abaixo já vem pronta e os pontos são os do Impostor.
            </ThemedText>
          ) : presetId === IMPOSTOR ? (
            <ThemedText type="small" themeColor="textSecondary">
              Todos recebem a mesma palavra secreta, menos o impostor. Cada um dá uma dica em voz
              alta, o grupo discute e vota em quem acha que é o impostor. O Impostor tem pontos
              próprios e não entra no ranking.
            </ThemedText>
          ) : (
            <>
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
            </>
          )}
        </View>

        {presetId === FODINHA ? (
          <PrimaryButton
            label={activeFodinha ? 'Continuar Fodinha' : 'Começar Fodinha'}
            icon="play-circle-outline"
            onPress={() => {
              startFodinha(db, sessionId, fodinhaLives);
              router.replace({
                pathname: '/sessao/[id]/fodinha',
                params: { id: String(sessionId) },
              });
            }}
          />
        ) : presetId === IMPOSTOR || presetId === SECRET_PLACE ? (
          <>
            {/* IMP-01.8: configura e começa o Impostor aqui mesmo; LOC-09 preenche o Local secreto. */}
            {presetId === SECRET_PLACE ? (
              <ImpostorSetup
                key="local-secreto"
                sessionId={sessionId}
                preset={SECRET_PLACE_PRESET}
                startLabel="Começar Local secreto"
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
