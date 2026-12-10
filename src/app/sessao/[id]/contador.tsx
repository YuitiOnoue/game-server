import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { Notice } from '@/components/notice';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  counterTypesQuery,
  createCounterType,
  deleteCounterType,
  renameCounterType,
} from '@/db/counters-repository';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { drawMembersQuery, groupMembersByTeam, lastDrawQuery } from '@/db/teams-repository';
import {
  counterTypeErrorMessage,
  MAX_COUNTER_NAME_LENGTH,
  parseInitialValue,
  validateCounterName,
  validateNewCounterType,
  type CounterScope,
} from '@/domain/counters';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useTheme } from '@/hooks/use-theme';

const SCOPES = [
  { value: 'player', label: 'Por jogador' },
  { value: 'team', label: 'Por time' },
] as const;

/** Criar um tipo de contador ou editar o nome e excluir (RF-12.2, RF-12.9). */
export default function CounterTypeScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id, typeId } = useLocalSearchParams<{ id: string; typeId?: string }>();
  const sessionId = Number(id);
  const editingId = typeId ? Number(typeId) : null;

  // Lidos uma vez: o formulário é um rascunho até salvar, e os contadores
  // nascem com os jogadores e times deste momento (RF-12.7).
  const [others] = useState(() => counterTypesQuery(db, sessionId).all());
  const [players] = useState(() => sessionPlayersQuery(db, sessionId).all());
  const readTeams = useCallback(() => {
    const draw = lastDrawQuery(db, sessionId).get();
    if (!draw) return [];
    return groupMembersByTeam(draw.teamCount, drawMembersQuery(db, draw.id).all()).filter(
      (t) => t.length > 0,
    );
  }, [db, sessionId]);
  const [teams, setTeams] = useState(readTeams);
  // RF-12.10: ao voltar do atalho "Sortear times", usa os times recém-sorteados.
  useFocusEffect(
    useCallback(() => {
      setTeams(readTeams());
    }, [readTeams]),
  );
  const existing = others.find((t) => t.id === editingId);

  const [name, setName] = useState(existing?.name ?? '');
  const [initialText, setInitialText] = useState('0');
  const [scope, setScope] = useState<CounterScope>('player');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [askDraw, setAskDraw] = useState(false);
  const { dialog: leaveDialog, leave } = useConfirmLeave(
    name !== (existing?.name ?? '') || initialText !== '0' || scope !== 'player',
  );

  if (editingId !== null && !existing) {
    return <NotFound message="Contador não encontrado." title="Editar contador" />;
  }

  const otherNames = others.filter((t) => t.id !== editingId).map((t) => t.name);

  const save = () => {
    if (existing) {
      const problem = validateCounterName(name, otherNames);
      if (problem) return setError(counterTypeErrorMessage[problem]);
      renameCounterType(db, sessionId, existing.id, name);
    } else {
      const problem = validateNewCounterType({ name, initialText, scope }, otherNames, {
        players: players.length,
        teams: teams.length,
      });
      if (problem) return setError(counterTypeErrorMessage[problem]);
      createCounterType(db, sessionId, {
        name,
        scope,
        initialValue: parseInitialValue(initialText) ?? 0,
        players,
        teams,
      });
    }
    leave(() => router.back());
  };

  const remove = () => {
    setConfirmDelete(false);
    if (existing) deleteCounterType(db, sessionId, existing.id);
    leave(() => router.back());
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: existing ? 'Editar contador' : 'Novo contador' }} />
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <ThemedText type="smallBold">Nome do contador</ThemedText>
            <TextField
              value={name}
              onChangeText={(text) => {
                setError(null);
                setName(text);
              }}
              placeholder="Ex.: Vidas, Moedas"
              maxLength={MAX_COUNTER_NAME_LENGTH}
              accessibilityLabel="Nome do contador"
              autoFocus={!existing}
            />
          </View>

          {!existing && (
            <>
              <View style={styles.section}>
                <ThemedText type="smallBold">Valor inicial</ThemedText>
                <TextField
                  value={initialText}
                  onChangeText={(text) => {
                    setError(null);
                    setInitialText(text.replace(/[^0-9-]/g, ''));
                  }}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  selectTextOnFocus
                  accessibilityLabel="Valor inicial"
                />
              </View>

              <View style={styles.section}>
                <ThemedText type="smallBold">Para quem</ThemedText>
                <SegmentedControl
                  options={SCOPES}
                  value={scope}
                  onChange={(value) => {
                    setError(null);
                    setScope(value);
                    // RF-12.10: sem times sorteados, oferece o atalho para sortear.
                    if (value === 'team' && teams.length === 0 && players.length >= 2) {
                      setAskDraw(true);
                    }
                  }}
                  accessibilityLabel="Para quem"
                />
                <Notice
                  text={
                    scope === 'player'
                      ? `Um contador para cada jogador de agora (${players.length}).`
                      : teams.length > 0
                        ? `Um contador para cada time do último sorteio (${teams.length}).`
                        : 'Sorteie os times antes de criar um contador por time.'
                  }
                />
                <Notice text="Quem entrar na sessão depois não ganha contador. Para incluir, crie o contador de novo." />
              </View>
            </>
          )}

          {existing && (
            <PrimaryButton
              icon={ACTION_ICONS.excluir}
              label="Excluir contador"
              variant="danger"
              onPress={() => setConfirmDelete(true)}
            />
          )}
        </ScrollView>

        <ScreenFooter>
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <PrimaryButton
            icon={existing ? ACTION_ICONS.salvar : ACTION_ICONS.criar}
            label={existing ? 'Salvar' : 'Criar contador'}
            onPress={save}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>

      <ConfirmDialog
        visible={askDraw}
        title="Nenhum time sorteado"
        message="O contador por time usa os times do último sorteio. Sortear agora? Depois você volta para cá."
        confirmLabel="Sortear times"
        cancelLabel="Agora não"
        onConfirm={() => {
          setAskDraw(false);
          router.push({
            pathname: '/sessao/[id]/sortear',
            params: { id: String(sessionId), voltar: 'contador' },
          });
        }}
        onCancel={() => setAskDraw(false)}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir contador?"
        message={`O contador "${existing?.name ?? ''}" e todos os valores dele serão apagados.`}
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
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
});
