import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { Notice } from '@/components/notice';
import { PlayerRow } from '@/components/player-row';
import { PrimaryButton, type ButtonIconName } from '@/components/primary-button';
import { ProfileSuggestions } from '@/components/profile-suggestions';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { activeMatchesQuery, lastMatchWithPlacementQuery } from '@/db/matches-repository';
import { removalImpact } from '@/db/player-removal';
import { listProfiles, sessionProfileIds } from '@/db/profiles-repository';
import {
  matches,
  playerProfiles,
  players as playersTable,
  profiles as profilesTable,
  type MatchRow,
} from '@/db/schema';
import {
  addPlayer,
  findDepartedPlayer,
  movePlayer,
  PlayerValidationError,
  removePlayer,
  renamePlayer,
  returnPlayer,
  sessionPlayersQuery,
  sortSessionPlayers,
} from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { activeMatchLabel } from '@/domain/active-matches';
import { needsTeams, smallestTeam } from '@/domain/match';
import { jogadoresVinculados } from '@/domain/online/lobby';
import {
  removalMessage,
  returnMessage,
  type DepartedPlayer,
  type RemovalImpact,
} from '@/domain/player-departure';
import { PLAYER_SORTS, type PlayerSort } from '@/domain/player-order';
import { suggestProfiles } from '@/domain/profiles';
import { MAX_PLAYER_NAME_LENGTH, MIN_PLAYERS } from '@/domain/session';
import { teamName } from '@/domain/teams';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';
import { useTheme } from '@/hooks/use-theme';
import { reportError } from '@/utils/error-reporter';

function errorMessage(error: unknown): string {
  if (error instanceof PlayerValidationError) return error.message;
  return `Não foi possível salvar. Tente de novo. (código ${reportError(error, 'salvar')})`;
}

/** O que perguntar a quem chega numa partida em andamento (RF-01.7). */
function newcomerQuestions(row: MatchRow) {
  const { state } = row;
  const teams = state.teams ?? state.turns.members;
  return {
    id: row.id,
    // Nome do jogo, para separar as perguntas quando há várias partidas (RF-01.3).
    label: activeMatchLabel(row.gameName),
    teams,
    askTeam: needsTeams(state.config) && teams.length > 0,
    askPoints: state.config.scoring.by === 'player',
    allowNegative: !!state.config.scoring.allowNegative,
    // Padrão: o time com menos jogadores.
    smallestTeam: smallestTeam(teams),
  };
}

/** Gerenciar jogadores de uma sessão existente (RF-01.2, RF-01.7, RF-01.9, RF-01.10). */
/** Ícone de cada ordenação (RF-01.12), em cima do texto nos botões lado a lado. */
const SORT_ICONS: Record<PlayerSort, ButtonIconName> = {
  placement: 'podium',
  alphabetical: 'sort-alphabetical-ascending',
  random: 'shuffle-variant',
  added: 'sort-numeric-ascending',
};

export default function SessionPlayersScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const sala = useSalaHost();
  const room = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala : null;
  const hostId = room?.hostId;
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const playerColors = usePlayerColors(sessionId);
  // Quem já jogou em outras sessões e não está nesta (RF-18.3).
  const profiles = useDbQuery(() => listProfiles(db), [profilesTable, playerProfiles]);
  const presentProfiles = useDbQuery(
    () => sessionProfileIds(db, sessionId),
    [playerProfiles, playersTable],
    sessionId,
  );

  const activeMatches = useDbQuery(
    () => activeMatchesQuery(db, sessionId).all(),
    [matches],
    sessionId,
  );
  // Quem chega no meio das partidas escolhe o time e/ou os pontos iniciais em cada uma (RF-01.7).
  // No Meu top 5 ele só joga na próxima partida (TOP-01.5).
  const newcomerMatches = activeMatches
    .filter((row) => !row.state.top5)
    .map(newcomerQuestions)
    .filter((m) => m.askTeam || m.askPoints);
  // "Por colocação" usa a última partida encerrada com colocação (RF-01.12).
  const hasPlacement = useDbQuery(
    () => lastMatchWithPlacementQuery(db, sessionId).get() !== undefined,
    [matches],
    sessionId,
  );
  const [sorting, setSorting] = useState(false);
  const [teams, setTeams] = useState<Record<number, number>>({});
  const [points, setPoints] = useState<Record<number, string>>({});

  const inputRef = useRef<TextInputInstance>(null);
  const [newPlayer, setNewPlayer] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Quem a confirmação de remover pergunta (RF-01.7).
  const [removing, setRemoving] = useState<{
    id: number;
    name: string;
    impact: RemovalImpact;
  } | null>(null);
  // Nome de quem saiu de uma partida em andamento: volta com os pontos ou entra como novo?
  const [returning, setReturning] = useState<{ typed: string; player: DepartedPlayer } | null>(
    null,
  );

  const add = (name: string) => {
    const player = findDepartedPlayer(db, sessionId, name);
    if (player) setReturning({ typed: name, player });
    else addNew(name);
  };

  const added = () => {
    setNewPlayer('');
    setPoints({});
    setError(null);
  };

  const bringBack = (name: string) => {
    try {
      returnPlayer(db, sessionId, name);
      added();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const addNew = (name: string) => {
    try {
      const options = Object.fromEntries(
        newcomerMatches.map((m) => {
          const parsed = Number.parseInt(points[m.id] ?? '', 10);
          return [
            m.id,
            {
              team: m.askTeam ? (teams[m.id] ?? m.smallestTeam) : undefined,
              points: m.askPoints && Number.isFinite(parsed) ? parsed : undefined,
            },
          ];
        }),
      );
      addPlayer(db, sessionId, name, options);
      added();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const addTyped = () => {
    add(newPlayer);
    inputRef.current?.focus();
  };

  const run = (action: () => void): string | null => {
    try {
      action();
      setError(null);
      return null;
    } catch (e) {
      const message = errorMessage(e);
      setError(message);
      return message;
    }
  };

  // Sem partida em andamento, remove com um toque (RF-01.7).
  const askRemove = (id: number, name: string) => {
    const impact = removalImpact(db, sessionId, id);
    if (impact) setRemoving({ id, name, impact });
    else run(() => removePlayer(db, sessionId, id));
  };

  const canRemove = players.length > MIN_PLAYERS;

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView
          contentContainerStyle={[styles.content, bottomInset]}
          keyboardShouldPersistTaps="handled">
          <ThemedText type="smallBold">Jogadores ({players.length})</ThemedText>
          <View style={styles.addRow}>
            <View style={styles.addInput}>
              <TextField
                ref={inputRef}
                value={newPlayer}
                onChangeText={(text) => {
                  setNewPlayer(text);
                  setError(null);
                }}
                placeholder="Nome do jogador"
                maxLength={MAX_PLAYER_NAME_LENGTH + 10}
                autoCapitalize="words"
                returnKeyType="done"
                onSubmitEditing={addTyped}
                submitBehavior="submit"
                invalid={!!error}
                accessibilityLabel="Nome do novo jogador"
              />
            </View>
            <PrimaryButton
              icon="account-plus-outline"
              label="Adicionar"
              size="medium"
              onPress={addTyped}
            />
          </View>
          {newcomerMatches.length > 0 && (
            <View style={[styles.matchCard, { backgroundColor: theme.backgroundElement }]}>
              <Notice
                text={
                  newcomerMatches.length === 1
                    ? 'Há uma partida em andamento: quem entrar agora joga a partida.'
                    : 'Há partidas em andamento: quem entrar agora joga todas elas.'
                }
              />
              {newcomerMatches.map((m) => (
                <View key={m.id} style={styles.newcomerMatch}>
                  {newcomerMatches.length > 1 && (
                    <ThemedText type="smallBold">{m.label}</ThemedText>
                  )}
                  {m.askTeam && (
                    <SegmentedControl
                      options={m.teams.map((_, i) => ({ value: i, label: teamName(i) }))}
                      value={teams[m.id] ?? m.smallestTeam}
                      onChange={(value) => setTeams({ ...teams, [m.id]: value })}
                      accessibilityLabel={
                        newcomerMatches.length > 1
                          ? `Time de quem entra em ${m.label}`
                          : 'Time de quem entra'
                      }
                      wrap
                    />
                  )}
                  {m.askPoints && (
                    <TextField
                      value={points[m.id] ?? ''}
                      onChangeText={(text) =>
                        setPoints({
                          ...points,
                          [m.id]: text.replace(m.allowNegative ? /[^0-9-]/g : /[^0-9]/g, ''),
                        })
                      }
                      placeholder="Pontos iniciais (0)"
                      keyboardType="numbers-and-punctuation"
                      maxLength={6}
                      accessibilityLabel={
                        newcomerMatches.length > 1
                          ? `Pontos iniciais de quem entra em ${m.label}`
                          : 'Pontos iniciais de quem entra'
                      }
                    />
                  )}
                </View>
              ))}
            </View>
          )}
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          )}
          <ProfileSuggestions
            profiles={suggestProfiles(
              profiles,
              { names: players.map((p) => p.name), profileIds: presentProfiles },
              newPlayer,
            )}
            onAdd={add}
          />

          {players.length > 1 && (
            <PrimaryButton
              icon={sorting ? 'check' : 'sort'}
              label={sorting ? 'Fechar ordenação' : 'Ordenar'}
              variant="secondary"
              size="medium"
              onPress={() => setSorting(!sorting)}
            />
          )}
          {sorting && players.length > 1 && (
            <View style={[styles.matchCard, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sortRow}>
                {PLAYER_SORTS.map((option) => (
                  <PrimaryButton
                    key={option.value}
                    label={option.label}
                    icon={SORT_ICONS[option.value]}
                    iconPosition="top"
                    size="medium"
                    style={styles.sortButton}
                    disabled={option.value === 'placement' && !hasPlacement}
                    onPress={() => run(() => sortSessionPlayers(db, sessionId, option.value))}
                  />
                ))}
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {hasPlacement
                  ? 'Por colocação usa a última partida com colocação.'
                  : 'Por colocação fica disponível depois que uma partida tiver colocação.'}
                {activeMatches.length > 0
                  ? ' As partidas em andamento não mudam: a nova ordem vale na próxima.'
                  : ''}
              </ThemedText>
            </View>
          )}

          <View style={styles.list}>
            {players.map((player, index) => (
              <PlayerRow
                key={player.id}
                index={index}
                name={player.name}
                color={playerColors[player.id]}
                isFirst={index === 0}
                isLast={index === players.length - 1}
                canRemove={canRemove && player.id !== hostId}
                onRename={(value) => run(() => renamePlayer(db, sessionId, player.id, value))}
                onMoveUp={() => run(() => movePlayer(db, sessionId, index, index - 1))}
                onMoveDown={() => run(() => movePlayer(db, sessionId, index, index + 1))}
                onRemove={() => askRemove(player.id, player.name)}
              />
            ))}
          </View>
          {!canRemove && <Notice text={`A sessão precisa de pelo menos ${MIN_PLAYERS} jogador.`} />}
        </ScrollView>
      </KeyboardAvoidingScreen>
      <ConfirmDialog
        visible={removing !== null}
        title={`Remover ${removing?.name ?? ''}?`}
        message={
          removing
            ? removalMessage(
                removing.name,
                removing.impact,
                !!room && jogadoresVinculados(room.lobby).includes(removing.id),
              )
            : undefined
        }
        confirmLabel="Remover"
        tone="danger"
        onConfirm={() => {
          if (removing) run(() => removePlayer(db, sessionId, removing.id));
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        visible={returning !== null}
        title={`Devolver os pontos de ${returning?.player.name ?? ''}?`}
        message={returning ? returnMessage(returning.player) : undefined}
        confirmLabel="Devolver os pontos"
        secondaryAction={{
          label: 'Entrar como novo',
          onPress: () => {
            if (returning) addNew(returning.typed);
            setReturning(null);
          },
        }}
        onConfirm={() => {
          if (returning) bringBack(returning.typed);
          setReturning(null);
        }}
        onCancel={() => setReturning(null)}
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
    gap: Spacing.two,
  },
  addRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'stretch',
  },
  addInput: {
    flex: 1,
    minWidth: 0,
  },
  matchCard: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  list: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  sortRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  newcomerMatch: {
    gap: Spacing.two,
  },
  sortButton: {
    flexGrow: 1,
    flexBasis: '45%',
  },
});
