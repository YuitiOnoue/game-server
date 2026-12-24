import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { ConstraintGroups } from '@/components/constraint-groups';
import { useDatabase } from '@/components/database-provider';
import { InlinePlayerNames, PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Notice } from '@/components/notice';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { characterListsQuery } from '@/db/characters-repository';
import { listPresets } from '@/db/presets-repository';
import { sessionRankingEntries } from '@/db/ranking-repository';
import {
  characterLists,
  externalResults,
  matches,
  players as playersTable,
  presets as presetsTable,
  qseResults,
} from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import {
  getDrawSettings,
  saveDraw,
  saveDrawSettings,
  type DrawMode,
  type DrawSettings,
} from '@/db/teams-repository';
import { hasLevels, levelStrengths } from '@/domain/characters';
import { presetForGame } from '@/domain/preset';
import {
  DEFAULT_WEIGHTS,
  drawRankedTeams,
  playerStrengths,
  rankedGames,
  teamStrength,
} from '@/domain/ranking';
import {
  drawErrorMessage,
  drawTeams,
  isUnevenSplit,
  MIN_TEAMS,
  playersPerTeamOptions,
  resolveTeamCount,
  sanitizeConstraints,
  teamCountOptions,
  teamName,
  teamSizes,
  type Teams,
} from '@/domain/teams';
import { useTheme } from '@/hooks/use-theme';
import { usePlayerColors } from '@/hooks/use-player-colors';

/** Modos oferecidos: montar times à mão é fixar todos os jogadores (RF-02.2). */
type ScreenMode = Exclude<DrawMode, 'manual'>;

const MODE_OPTIONS: SegmentOption<ScreenMode>[] = [
  { value: 'random', label: 'Aleatório' },
  { value: 'ranked', label: 'Ranqueado' },
];

const SIZING_OPTIONS: SegmentOption<DrawSettings['sizingBy']>[] = [
  { value: 'teamCount', label: 'Nº de times' },
  { value: 'playersPerTeam', label: 'Por time' },
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Configurar e realizar o sorteio de times (RF-02). */
export default function DrawTeamsScreen() {
  const theme = useTheme();
  const db = useDatabase();
  // `voltar=partida`/`contador`: veio do atalho da Partida offline (RF-03.7) ou do
  // contador por time (RF-12.10).
  const { id, voltar } = useLocalSearchParams<{ id: string; voltar?: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const playerColors = usePlayerColors(sessionId);
  const playerCount = players.length;
  // Histórico da sessão para o modo ranqueado (RF-02.3).
  const entries = useDbQuery(
    () => sessionRankingEntries(db, sessionId),
    [matches, externalResults, qseResults],
    sessionId,
  );
  const presetList = useDbQuery(() => listPresets(db), [presetsTable]);
  // Último sorteio (RF-02.9): o ranqueado evita repetir a mesma divisão (RF-02.3.4).
  const lastDraw = useLastDraw(db, sessionId);
  const games = rankedGames(entries);
  // Listas de personagens com nível servem para o ranqueado por níveis (RF-02.3.5).
  const levelLists = useDbQuery(() => characterListsQuery(db).all(), [characterLists]).filter((l) =>
    hasLevels(l.entries),
  );

  // Configuração salva na sessão; restrições ficam guardadas para o próximo sorteio (RF-02.5).
  const [settings, setSettings] = useState<DrawSettings>(() => getDrawSettings(db, sessionId));
  const [error, setError] = useState<string | null>(null);
  const [pendingTeams, setPendingTeams] = useState<Teams | null>(null);
  const [fixedOpen, setFixedOpen] = useState(false);

  // Grava só quando a pessoa muda uma opção: abrir a tela não escreve no banco (RF-02.5).
  const update = (patch: Partial<DrawSettings>) => {
    setError(null);
    const next = { ...settings, ...patch };
    setSettings(next);
    saveDrawSettings(db, sessionId, next);
  };

  // Sem histórico nem lista com níveis, o modo ranqueado não é oferecido (RF-02.3.3).
  const rankedAvailable = games.length > 0 || levelLists.length > 0;
  const mode: ScreenMode = settings.mode === 'ranked' && rankedAvailable ? 'ranked' : 'random';
  const source: DrawSettings['rankedSource'] =
    games.length === 0 ? 'levels' : levelLists.length === 0 ? 'results' : settings.rankedSource;
  const levelList = levelLists.find((l) => l.id === settings.rankedListId) ?? levelLists[0];
  const game =
    source === 'results'
      ? (games.find((g) => g.key === settings.rankedGame) ?? games[0])
      : undefined;
  // Pesos do preset com o nome do jogo, ou os padrão (RF-02.3.1).
  const gamePreset = game ? presetForGame(presetList, game.key) : undefined;
  const weights = gamePreset?.config.weights ?? DEFAULT_WEIGHTS;

  // Limites dependem da quantidade de jogadores (RF-02.6).
  const sizingOptions =
    settings.sizingBy === 'teamCount'
      ? teamCountOptions(playerCount)
      : playersPerTeamOptions(playerCount);
  const sizingMin = sizingOptions[0] ?? MIN_TEAMS;
  const sizingMax = sizingOptions[sizingOptions.length - 1] ?? MIN_TEAMS;
  const sizingValue = clamp(settings.sizingValue, sizingMin, sizingMax);
  const teamCount = resolveTeamCount(playerCount, { by: settings.sizingBy, value: sizingValue });
  const sizes = teamSizes(playerCount, teamCount);

  // O React Compiler memoriza estes cálculos automaticamente.
  const playerIds = players.map((p) => p.id);
  const constraints = sanitizeConstraints(settings.constraints, playerIds, teamCount);
  // Fixar jogador fica recolhido: por padrão todos entram no sorteio (RF-02.5).
  const fixedCount = Object.keys(constraints.fixed).length;
  const allFixed = fixedCount === playerCount;
  const showFixed = fixedOpen || fixedCount > 0;
  const strengths =
    mode !== 'ranked'
      ? null
      : game
        ? playerStrengths(entries, game.key, playerIds, weights)
        : levelList
          ? levelStrengths(players, levelList.entries)
          : null;
  const rankedLabel = game?.label ?? levelList?.name;

  const teamOptions: SegmentOption<number>[] = Array.from({ length: teamCount }, (_, i) => ({
    value: i,
    label: `T${i + 1}`,
    accessibilityLabel: teamName(i),
  }));

  if (playerCount < MIN_TEAMS) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">
          São necessários pelo menos 2 jogadores para sortear times.
        </ThemedText>
      </ThemedView>
    );
  }

  const finish = (teams: Teams) => {
    setPendingTeams(null);
    const ranked =
      strengths && rankedLabel
        ? {
            game: rankedLabel,
            teamStrengths: teams.map((team) => Math.round(teamStrength(team, strengths))),
          }
        : undefined;
    saveDraw(db, sessionId, mode, teams, ranked);
    router.replace({
      pathname: '/sessao/[id]/times',
      params: voltar ? { id: String(sessionId), voltar } : { id: String(sessionId) },
    });
  };

  const draw = () => {
    const result = strengths
      ? drawRankedTeams(playerIds, teamCount, strengths, constraints, {
          previous: lastDraw?.teams.map((team) => team.map((m) => m.playerId)),
        })
      : drawTeams(playerIds, teamCount, constraints);
    if (!result.ok) return setError(drawErrorMessage[result.error]);
    // Divisão desigual: avisa antes de mostrar o resultado (RF-02.7).
    if (isUnevenSplit(result.teams)) return setPendingTeams(result.teams);
    finish(result.teams);
  };

  const summary = `${teamCount} times · ${sizes.join(' / ')} jogadores`;

  function rankedNames(divisor: number) {
    return players.map((p) => ({
      name: `${p.name} ${Math.round(strengths?.[p.id] ?? 0) / divisor}`,
      color: playerColors[p.id],
    }));
  }
  const levelIntro =
    'Nível de 1 a 10 (sem nível = média do grupo), ignorando os resultados da sessão:';
  const strengthIntro = `Força de 0 a 100 (${gamePreset ? `pesos do preset ${gamePreset.name}` : 'pesos padrão'}):`;
  const namedStrengths = strengths ? rankedNames(game ? 1 : 10) : [];
  const rankNotice = (intro: string) => (
    <Notice
      accessibilityLabel={`${intro} ${namedStrengths.map((p) => p.name).join(' · ')}`}
      text={
        <>
          {intro} <InlinePlayerNames separator=" · " names={namedStrengths} />
        </>
      }
    />
  );

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {rankedAvailable ? (
          <View style={styles.section}>
            <ThemedText type="smallBold">Modo</ThemedText>
            <SegmentedControl
              options={MODE_OPTIONS}
              value={mode}
              onChange={(value) => update({ mode: value })}
              accessibilityLabel="Modo do sorteio"
            />
          </View>
        ) : (
          // Só há o sorteio aleatório: o seletor de modo não aparece (RF-02.3.3).
          <Notice text="O modo ranqueado aparece depois da primeira partida encerrada na sessão, ou com uma lista de personagens com níveis." />
        )}

        {mode === 'ranked' && games.length > 0 && levelLists.length > 0 && (
          <View style={styles.section}>
            <ThemedText type="smallBold">Força</ThemedText>
            <SegmentedControl
              options={[
                { value: 'results' as const, label: 'Resultados da sessão' },
                { value: 'levels' as const, label: 'Níveis da lista' },
              ]}
              value={source}
              onChange={(rankedSource) => update({ rankedSource })}
              accessibilityLabel="Força do ranqueado"
              wrap
            />
          </View>
        )}

        {mode === 'ranked' && !game && levelList && strengths && (
          <View style={styles.section}>
            <ThemedText type="smallBold">Níveis da lista</ThemedText>
            <SegmentedControl
              options={levelLists.map((l) => ({ value: l.id, label: l.name }))}
              value={levelList.id}
              onChange={(rankedListId) => update({ rankedListId })}
              accessibilityLabel="Lista com níveis"
              wrap
            />
            {rankNotice(levelIntro)}
          </View>
        )}

        {mode === 'ranked' && game && strengths && (
          <View style={styles.section}>
            <ThemedText type="smallBold">Equilibrar pelo jogo</ThemedText>
            <SegmentedControl
              options={games.map((g) => ({
                value: g.key,
                label: `${g.label} (${g.count})`,
                accessibilityLabel: `${g.label}, ${g.count} ${g.count === 1 ? 'partida' : 'partidas'}`,
              }))}
              value={game.key}
              onChange={(rankedGame) => update({ rankedGame })}
              accessibilityLabel="Jogo do ranking"
              wrap
            />
            {rankNotice(strengthIntro)}
          </View>
        )}

        <View style={styles.section}>
          <ThemedText type="smallBold">Dividir por</ThemedText>
          <SegmentedControl
            options={SIZING_OPTIONS}
            value={settings.sizingBy}
            onChange={(sizingBy) =>
              update({ sizingBy, sizingValue: sizingBy === 'teamCount' ? MIN_TEAMS : 2 })
            }
            accessibilityLabel="Dividir por"
          />
          <View style={styles.stepperRow}>
            <Stepper
              value={sizingValue}
              min={sizingMin}
              max={sizingMax}
              onChange={(value) => update({ sizingValue: value })}
              label={settings.sizingBy === 'teamCount' ? 'número de times' : 'jogadores por time'}
            />
            <ThemedText themeColor="textSecondary" style={styles.summary}>
              {summary}
            </ThemedText>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold">Fixar jogador em um time</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {fixedCount === 0
              ? 'Todos entram no sorteio.'
              : allFixed
                ? 'Todos estão fixos: os times saem como foram escolhidos, sem sorteio.'
                : 'Jogadores fixos não entram no sorteio. Os demais são sorteados.'}
          </ThemedText>
          {showFixed ? (
            <>
              {players.map((player) => {
                const fixedTeam = constraints.fixed[player.id];
                const setFixed = (team: number | undefined) => {
                  const fixed = { ...constraints.fixed };
                  if (team === undefined) delete fixed[player.id];
                  else fixed[player.id] = team;
                  update({ constraints: { ...constraints, fixed } });
                };
                return (
                  <View
                    key={player.id}
                    style={[styles.playerRow, { backgroundColor: theme.backgroundElement }]}>
                    <View style={styles.playerHeader}>
                      <PlayerColorMark color={playerColors[player.id]} />
                      <ThemedText style={styles.playerName} numberOfLines={1}>
                        {player.name}
                      </ThemedText>
                      {/* "Sorteio" fica separado dos times, para a escolha de time ficar clara. */}
                      <Pressable
                        accessibilityRole="radio"
                        aria-checked={fixedTeam === undefined}
                        accessibilityLabel={`${player.name} no sorteio`}
                        onPress={() => setFixed(undefined)}
                        style={({ pressed }) => [
                          styles.drawChip,
                          {
                            backgroundColor:
                              fixedTeam === undefined ? theme.accent : theme.backgroundSelected,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <MaterialCommunityIcons
                          name="shuffle-variant"
                          size={20}
                          color={fixedTeam === undefined ? theme.onAccent : theme.text}
                        />
                        <ThemedText
                          type="smallBold"
                          style={{ color: fixedTeam === undefined ? theme.onAccent : theme.text }}>
                          Sorteio
                        </ThemedText>
                      </Pressable>
                    </View>
                    <SegmentedControl
                      options={teamOptions}
                      value={fixedTeam}
                      onChange={setFixed}
                      accessibilityLabel={`Fixar ${player.name}`}
                      wrap={teamCount > 4}
                    />
                  </View>
                );
              })}
              <PrimaryButton
                icon={ACTION_ICONS.cancelar}
                label={fixedCount === 0 ? 'Recolher' : 'Soltar todos'}
                size="medium"
                variant="secondary"
                onPress={() => {
                  update({ constraints: { ...constraints, fixed: {} } });
                  setFixedOpen(false);
                }}
              />
            </>
          ) : (
            <PrimaryButton
              icon="pin-outline"
              label="Fixar jogador"
              size="medium"
              variant="secondary"
              onPress={() => setFixedOpen(true)}
            />
          )}
        </View>

        <ConstraintGroups
          title="Sempre juntos"
          description="Ficam sempre no mesmo time (ex.: casal)."
          players={players}
          colors={playerColors}
          groups={constraints.together}
          onChange={(together) => update({ constraints: { ...constraints, together } })}
        />

        <ConstraintGroups
          title="Sempre separados"
          description="Ficam sempre em times diferentes (ex.: rivais)."
          players={players}
          colors={playerColors}
          groups={constraints.apart}
          onChange={(apart) => update({ constraints: { ...constraints, apart } })}
        />
      </ScrollView>

      <ScreenFooter>
        {error && (
          <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
        <PrimaryButton
          label={allFixed ? 'Confirmar times' : 'Sortear'}
          icon={allFixed ? ACTION_ICONS.confirmar : 'shuffle-variant'}
          onPress={draw}
        />
      </ScreenFooter>

      <ConfirmDialog
        visible={pendingTeams !== null}
        title="Times desiguais"
        message={`${playerCount} jogadores em ${teamCount} times: ${(pendingTeams ?? []).map((t) => t.length).join(', ')} jogadores. Deseja continuar?`}
        confirmLabel="Continuar"
        cancelLabel="Ajustar"
        onConfirm={() => pendingTeams && finish(pendingTeams)}
        onCancel={() => setPendingTeams(null)}
      />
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
    padding: Spacing.four,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    flexWrap: 'wrap',
  },
  summary: {
    flex: 1,
    minWidth: 140,
  },
  playerRow: {
    padding: Spacing.three,
    borderRadius: 12,
    gap: Spacing.two,
  },
  playerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  playerName: {
    flex: 1,
    fontSize: 18,
  },
  drawChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: 22,
  },
  pressed: {
    opacity: 0.75,
  },
});
