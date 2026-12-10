import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  createCustomDie,
  customDiceQuery,
  deleteCustomDie,
  updateCustomDie,
} from '@/db/dice-repository';
import {
  customDieErrorMessage,
  MAX_CUSTOM_FACES,
  MAX_DIE_NAME_LENGTH,
  MAX_FACE_LENGTH,
  MIN_CUSTOM_FACES,
  resizeFaces,
  validateCustomDie,
} from '@/domain/dice';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';
import { useTheme } from '@/hooks/use-theme';

const DEFAULT_FACE_COUNT = 6;

/** Criar ou editar um dado personalizado da sessão (RF-06.12). */
export default function CustomDieScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id, dieId } = useLocalSearchParams<{ id: string; dieId?: string }>();
  const sessionId = Number(id);
  const editingId = dieId ? Number(dieId) : null;

  // Lido uma vez: o formulário é um rascunho até salvar.
  const [others] = useState(() => customDiceQuery(db, sessionId).all());
  const existing = others.find((d) => d.id === editingId);
  const [name, setName] = useState(existing?.name ?? '');
  const [faces, setFaces] = useState<string[]>(
    () => existing?.faces ?? resizeFaces([], DEFAULT_FACE_COUNT),
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [initial] = useState(() => JSON.stringify({ name, faces }));
  const { dialog: leaveDialog, leave } = useConfirmLeave(
    JSON.stringify({ name, faces }) !== initial,
  );

  if (editingId !== null && !existing) {
    return <NotFound message="Dado não encontrado." title="Editar dado" />;
  }

  const setFace = (index: number, value: string) => {
    setError(null);
    setFaces((current) => current.map((face, i) => (i === index ? value : face)));
  };

  const save = () => {
    const otherNames = others.filter((d) => d.id !== editingId).map((d) => d.name);
    const problem = validateCustomDie({ name, faces }, otherNames);
    if (problem) return setError(customDieErrorMessage[problem]);
    if (editingId === null) createCustomDie(db, sessionId, { name, faces });
    else updateCustomDie(db, sessionId, editingId, { name, faces });
    leave(() => router.back());
  };

  const remove = () => {
    setConfirmDelete(false);
    if (editingId !== null) deleteCustomDie(db, sessionId, editingId);
    leave(() => router.back());
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: existing ? 'Editar dado' : 'Novo dado' }} />
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <ThemedText type="smallBold">Nome do dado</ThemedText>
            <TextField
              value={name}
              onChangeText={(text) => {
                setError(null);
                setName(text);
              }}
              placeholder="Ex.: Cores, Direção, Bônus"
              maxLength={MAX_DIE_NAME_LENGTH}
              accessibilityLabel="Nome do dado"
              autoFocus={!existing}
            />
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">Quantidade de faces</ThemedText>
            <Stepper
              value={faces.length}
              min={MIN_CUSTOM_FACES}
              max={MAX_CUSTOM_FACES}
              onChange={(count) => {
                setError(null);
                setFaces((current) => resizeFaces(current, count));
              }}
              label="quantidade de faces"
            />
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">Valor de cada face</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Texto livre. Faces com números inteiros (ex.: 3, -1) entram na soma.
            </ThemedText>
            {faces.map((face, index) => (
              <View key={index} style={styles.faceRow}>
                <ThemedText themeColor="textSecondary" style={styles.faceNumber}>
                  {index + 1}
                </ThemedText>
                <View style={styles.faceField}>
                  <TextField
                    value={face}
                    onChangeText={(text) => setFace(index, text)}
                    placeholder={`Face ${index + 1}`}
                    maxLength={MAX_FACE_LENGTH}
                    accessibilityLabel={`Face ${index + 1}`}
                  />
                </View>
              </View>
            ))}
          </View>

          {existing && (
            <PrimaryButton
              icon={ACTION_ICONS.excluir}
              label="Excluir dado"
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
            label={existing ? 'Salvar' : 'Criar dado'}
            onPress={save}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>

      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir dado?"
        message={`O dado "${existing?.name ?? ''}" sai da tela de dados. As jogadas já feitas continuam no histórico.`}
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
  faceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  faceNumber: {
    width: 28,
    textAlign: 'right',
  },
  faceField: {
    flex: 1,
    minWidth: 0,
  },
});
