import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { loadProfileStats, STATS_TABLES } from '@/db/player-stats-repository';
import { deleteProfile, getProfile, renameProfile } from '@/db/profiles-repository';
import { playerProfiles, profiles } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { formatStats } from '@/domain/player-stats';
import { formatSessionCount, profileNameErrorMessage } from '@/domain/profiles';
import { MAX_PLAYER_NAME_LENGTH } from '@/domain/session';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useTheme } from '@/hooks/use-theme';

/** Editar, juntar ou excluir um perfil de jogador (RF-18.5, RF-18.7). */
export default function ProfileScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Refeitas ao voltar de "Juntar perfis" (RF-18.7).
  const profile = useDbQuery(() => getProfile(db, Number(id)), [profiles, playerProfiles], id);
  const stats = useDbQuery(() => loadProfileStats(db).get(Number(id)), STATS_TABLES, id);
  const [name, setName] = useState(profile?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { dialog: leaveDialog, leave } = useConfirmLeave(!!profile && name !== profile.name);

  if (!profile) return <NotFound title="Perfil" message="Perfil não encontrado." />;

  const save = () => {
    const result = renameProfile(db, profile.id, name);
    if (result) setError(profileNameErrorMessage[result]);
    else leave(() => router.back());
  };

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <FieldLabel>Nome</FieldLabel>
            <TextField
              value={name}
              onChangeText={(text) => {
                setName(text);
                setError(null);
              }}
              maxLength={MAX_PLAYER_NAME_LENGTH}
              autoCapitalize="words"
              invalid={!!error}
              accessibilityLabel="Nome do perfil"
            />
            {error && (
              <ThemedText type="small" themeColor="danger" accessibilityRole="alert">
                {error}
              </ThemedText>
            )}
            <ThemedText type="small" themeColor="textSecondary">
              {`Jogou em ${formatSessionCount(profile.sessionCount)}. O nome nas sessões já criadas fica como está.`}
            </ThemedText>
          </View>
          {/* RF-18.6: total e cada jogo, do mais jogado para o menos. */}
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <FieldLabel>Estatísticas</FieldLabel>
            {stats ? (
              <>
                <ThemedText type="smallBold">{formatStats(stats)}</ThemedText>
                {stats.games.map((game) => (
                  <View key={game.key} style={[styles.game, { borderTopColor: theme.border }]}>
                    <ThemedText>{game.game}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {formatStats(game)}
                    </ThemedText>
                  </View>
                ))}
              </>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Nenhuma partida encerrada ainda.
              </ThemedText>
            )}
          </View>
          <PrimaryButton
            icon={ACTION_ICONS.juntar}
            label="Juntar com outro perfil"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/perfis/juntar/[id]', params: { id: String(profile.id) } })
            }
          />
          <PrimaryButton
            icon={ACTION_ICONS.excluir}
            label="Excluir perfil"
            variant="danger"
            onPress={() => setConfirmDelete(true)}
          />
        </ScrollView>
        <ScreenFooter>
          <PrimaryButton
            icon={ACTION_ICONS.salvar}
            label="Salvar"
            onPress={save}
            disabled={!!error}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>
      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir perfil?"
        message={`"${profile.name}" sai da lista e perde as estatísticas. As sessões e as partidas continuam salvas.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={() => {
          setConfirmDelete(false);
          deleteProfile(db, profile.id);
          leave(() => router.back());
        }}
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
  game: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
});
