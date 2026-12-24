import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { PlayerRow } from '@/components/player-row';
import { PrimaryButton } from '@/components/primary-button';
import { ProfileSuggestions } from '@/components/profile-suggestions';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { listProfiles } from '@/db/profiles-repository';
import { createSession } from '@/db/sessions-repository';
import { errorDetail } from '@/db/transaction-error';
import { suggestProfiles } from '@/domain/profiles';
import {
  MAX_PLAYER_NAME_LENGTH,
  MAX_SESSION_NAME_LENGTH,
  canCreateSession,
  defaultSessionName,
  moveItem,
  normalizeName,
  playerNameErrorMessage,
  resolveSessionName,
  validatePlayerName,
} from '@/domain/session';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';
import { reportError } from '@/utils/error-reporter';

/** Nova sessão: nome opcional + cadastro de jogadores (RF-01.1, RF-01.2, RF-01.9, RF-01.10). */
export default function NewSessionScreen() {
  const theme = useTheme();
  const colorAt = usePlayerPalette();
  const db = useDatabase();
  const placeholderName = useMemo(() => defaultSessionName(new Date()), []);
  const playerInputRef = useRef<TextInputInstance>(null);

  const [profiles] = useState(() => listProfiles(db));

  const [sessionName, setSessionName] = useState('');
  const [players, setPlayers] = useState<string[]>([]);
  const [newPlayer, setNewPlayer] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { dialog: leaveDialog, leave } = useConfirmLeave(
    players.length > 0 || sessionName.trim() !== '' || newPlayer.trim() !== '',
    { message: 'O nome e os jogadores digitados não vão ser guardados.' },
  );

  const addPlayer = (name: string) => {
    const error = validatePlayerName(name, players);
    if (error) {
      setAddError(playerNameErrorMessage[error]);
      return;
    }
    setPlayers((current) => [...current, normalizeName(name)]);
    setNewPlayer('');
    setAddError(null);
  };

  const addTyped = () => {
    addPlayer(newPlayer);
    playerInputRef.current?.focus();
  };

  const renamePlayer = (index: number, name: string): string | null => {
    const error = validatePlayerName(name, players, index);
    if (error) return playerNameErrorMessage[error];
    setPlayers((current) => current.map((p, i) => (i === index ? normalizeName(name) : p)));
    return null;
  };

  const startSession = () => {
    if (!canCreateSession(players) || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const id = createSession(db, resolveSessionName(sessionName, new Date()), players);
      leave(() => router.replace({ pathname: '/sessao/[id]', params: { id: String(id) } }));
    } catch (e) {
      const code = reportError(e, 'salvar');
      setSaveError(`Não foi possível salvar a sessão. Detalhe: ${errorDetail(e)} (código ${code})`);
      setSaving(false);
    }
  };

  const canStart = canCreateSession(players);

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <ThemedText type="smallBold">Nome da sessão (opcional)</ThemedText>
            <TextField
              value={sessionName}
              onChangeText={setSessionName}
              placeholder={placeholderName}
              maxLength={MAX_SESSION_NAME_LENGTH}
              returnKeyType="next"
              onSubmitEditing={() => playerInputRef.current?.focus()}
              submitBehavior="submit"
              accessibilityLabel="Nome da sessão"
            />
            <ThemedText type="small" themeColor="textSecondary">
              Se ficar em branco, a sessão recebe a data e a hora.
            </ThemedText>
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">Jogadores ({players.length})</ThemedText>
            <View style={styles.addRow}>
              <View style={styles.addInput}>
                <TextField
                  ref={playerInputRef}
                  value={newPlayer}
                  onChangeText={(text) => {
                    setNewPlayer(text);
                    setAddError(null);
                  }}
                  placeholder="Nome do jogador"
                  maxLength={MAX_PLAYER_NAME_LENGTH + 10}
                  autoCapitalize="words"
                  returnKeyType="done"
                  onSubmitEditing={addTyped}
                  submitBehavior="submit"
                  invalid={!!addError}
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
            {addError && (
              <ThemedText type="small" style={{ color: theme.danger }}>
                {addError}
              </ThemedText>
            )}
            <ProfileSuggestions
              profiles={suggestProfiles(profiles, { names: players }, newPlayer)}
              onAdd={addPlayer}
            />

            {players.length === 0 ? (
              <ThemedText themeColor="textSecondary" style={styles.empty}>
                Nenhum jogador ainda. Adicione pelo menos 1 para começar.
              </ThemedText>
            ) : (
              <View style={styles.list}>
                {players.map((name, index) => (
                  <PlayerRow
                    key={name}
                    index={index}
                    name={name}
                    color={colorAt(index)}
                    isFirst={index === 0}
                    isLast={index === players.length - 1}
                    onRename={(value) => renamePlayer(index, value)}
                    onMoveUp={() => setPlayers((current) => moveItem(current, index, index - 1))}
                    onMoveDown={() => setPlayers((current) => moveItem(current, index, index + 1))}
                    onRemove={() => setPlayers((current) => current.filter((_, i) => i !== index))}
                  />
                ))}
              </View>
            )}
          </View>
        </ScrollView>

        <ScreenFooter>
          {saveError && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {saveError}
            </ThemedText>
          )}
          <PrimaryButton
            icon={ACTION_ICONS.comecar}
            label="Começar sessão"
            onPress={startSession}
            disabled={!canStart || saving}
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
    gap: Spacing.five,
  },
  section: {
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
  empty: {
    paddingVertical: Spacing.three,
  },
  list: {
    gap: Spacing.two,
  },
});
