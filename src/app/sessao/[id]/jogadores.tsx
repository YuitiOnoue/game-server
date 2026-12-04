import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type TextInputInstance,
} from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { PlayerRow } from '@/components/player-row';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  addPlayer,
  movePlayer,
  PlayerValidationError,
  removePlayer,
  renamePlayer,
  sessionPlayersQuery,
} from '@/db/sessions-repository';
import { activeMatchQuery } from '@/db/matches-repository';
import { matches, players as playersTable } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { needsTeams } from '@/domain/match';
import { MAX_PLAYER_NAME_LENGTH, MIN_PLAYERS } from '@/domain/session';
import { teamName } from '@/domain/teams';
import { useTheme } from '@/hooks/use-theme';

function errorMessage(error: unknown): string {
  if (error instanceof PlayerValidationError) return error.message;
  return 'Não foi possível salvar. Tente de novo.';
}

/** Gerenciar jogadores de uma sessão existente (RF-01.2, RF-01.7, RF-01.9, RF-01.10). */
export default function SessionPlayersScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );

  const activeMatch = useDbQuery(
    () => activeMatchQuery(db, sessionId).get()?.state ?? null,
    [matches],
    sessionId,
  );
  // Quem chega no meio da partida escolhe o time e/ou os pontos iniciais (RF-01.7).
  const matchTeams = activeMatch ? (activeMatch.teams ?? activeMatch.turns.members) : [];
  const askTeam = !!activeMatch && needsTeams(activeMatch.config) && matchTeams.length > 0;
  const askPoints = !!activeMatch && activeMatch.config.scoring.by === 'player';
  const allowNegative = !!activeMatch?.config.scoring.allowNegative;
  // Padrão: o time com menos jogadores.
  const smallestTeam = matchTeams.reduce(
    (best, team, i) => (team.length < matchTeams[best].length ? i : best),
    0,
  );
  const [team, setTeam] = useState<number | null>(null);
  const [points, setPoints] = useState('');

  const inputRef = useRef<TextInputInstance>(null);
  const [newPlayer, setNewPlayer] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    try {
      const parsed = Number.parseInt(points, 10);
      addPlayer(db, sessionId, newPlayer, {
        team: askTeam ? (team ?? smallestTeam) : undefined,
        points: askPoints && Number.isFinite(parsed) ? parsed : undefined,
      });
      setNewPlayer('');
      setPoints('');
      setError(null);
      inputRef.current?.focus();
    } catch (e) {
      setError(errorMessage(e));
    }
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

  const canRemove = players.length > MIN_PLAYERS;

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
                onSubmitEditing={add}
                submitBehavior="submit"
                invalid={!!error}
                accessibilityLabel="Nome do novo jogador"
              />
            </View>
            <PrimaryButton label="Adicionar" size="medium" onPress={add} />
          </View>
          {activeMatch && (askTeam || askPoints) && (
            <View style={[styles.matchCard, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="small" themeColor="textSecondary">
                Há uma partida em andamento: quem entrar agora joga a partida.
              </ThemedText>
              {askTeam && (
                <SegmentedControl
                  options={matchTeams.map((_, i) => ({ value: i, label: teamName(i) }))}
                  value={team ?? smallestTeam}
                  onChange={setTeam}
                  accessibilityLabel="Time de quem entra"
                  wrap
                />
              )}
              {askPoints && (
                <TextField
                  value={points}
                  onChangeText={(text) =>
                    setPoints(text.replace(allowNegative ? /[^0-9-]/g : /[^0-9]/g, ''))
                  }
                  placeholder="Pontos iniciais (0)"
                  keyboardType="numbers-and-punctuation"
                  maxLength={6}
                  accessibilityLabel="Pontos iniciais de quem entra"
                />
              )}
            </View>
          )}
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          )}

          <View style={styles.list}>
            {players.map((player, index) => (
              <PlayerRow
                key={player.id}
                index={index}
                name={player.name}
                isFirst={index === 0}
                isLast={index === players.length - 1}
                canRemove={canRemove}
                onRename={(value) => run(() => renamePlayer(db, sessionId, player.id, value))}
                onMoveUp={() => run(() => movePlayer(db, sessionId, index, index - 1))}
                onMoveDown={() => run(() => movePlayer(db, sessionId, index, index + 1))}
                onRemove={() => run(() => removePlayer(db, sessionId, player.id))}
              />
            ))}
          </View>
          {!canRemove && (
            <ThemedText type="small" themeColor="textSecondary">
              A sessão precisa de pelo menos {MIN_PLAYERS} jogador.
            </ThemedText>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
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
});
