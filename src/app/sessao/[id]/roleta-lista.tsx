import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { PrimaryButton } from '@/components/primary-button';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { resizeFaces } from '@/domain/dice';
import {
  createWheelList,
  deleteWheelList,
  updateWheelList,
  wheelListsQuery,
} from '@/db/wheel-repository';
import {
  MAX_WHEEL_NAME_LENGTH,
  MAX_WHEEL_OPTION_LENGTH,
  MAX_WHEEL_OPTIONS,
  MIN_WHEEL_OPTIONS,
  validateWheelList,
  wheelListErrorMessage,
} from '@/domain/wheel';
import { useTheme } from '@/hooks/use-theme';

const DEFAULT_OPTION_COUNT = 4;

/** Criar ou editar uma lista de opções da roleta (RF-06.3). */
export default function WheelListScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id, listId } = useLocalSearchParams<{ id: string; listId?: string }>();
  const sessionId = Number(id);
  const editingId = listId ? Number(listId) : null;

  // Lido uma vez: o formulário é um rascunho até salvar.
  const [others] = useState(() => wheelListsQuery(db, sessionId).all());
  const existing = others.find((d) => d.id === editingId);
  const [name, setName] = useState(existing?.name ?? '');
  const [options, setOptions] = useState<string[]>(
    () => existing?.options ?? resizeFaces([], DEFAULT_OPTION_COUNT),
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (editingId !== null && !existing) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Editar lista' }} />
        <ThemedText themeColor="textSecondary">Lista não encontrada.</ThemedText>
      </ThemedView>
    );
  }

  const setOption = (index: number, value: string) => {
    setError(null);
    setOptions((current) => current.map((option, i) => (i === index ? value : option)));
  };

  const save = () => {
    const otherNames = others.filter((d) => d.id !== editingId).map((d) => d.name);
    const problem = validateWheelList({ name, options }, otherNames);
    if (problem) return setError(wheelListErrorMessage[problem]);
    if (editingId === null) createWheelList(db, sessionId, { name, options });
    else updateWheelList(db, sessionId, editingId, { name, options });
    router.back();
  };

  const remove = () => {
    setConfirmDelete(false);
    if (editingId !== null) deleteWheelList(db, sessionId, editingId);
    router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: existing ? 'Editar lista' : 'Nova lista' }} />
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <ThemedText type="smallBold">Nome da lista</ThemedText>
            <TextField
              value={name}
              onChangeText={(text) => {
                setError(null);
                setName(text);
              }}
              placeholder="Ex.: Comida, Prendas"
              maxLength={MAX_WHEEL_NAME_LENGTH}
              accessibilityLabel="Nome da lista"
              autoFocus={!existing}
            />
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">Quantidade de opções</ThemedText>
            <Stepper
              value={options.length}
              min={MIN_WHEEL_OPTIONS}
              max={MAX_WHEEL_OPTIONS}
              onChange={(count) => {
                setError(null);
                setOptions((current) => resizeFaces(current, count));
              }}
              label="quantidade de opções"
            />
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">Opções</ThemedText>
            {options.map((option, index) => (
              <View key={index} style={styles.optionRow}>
                <ThemedText themeColor="textSecondary" style={styles.optionNumber}>
                  {index + 1}
                </ThemedText>
                <View style={styles.optionField}>
                  <TextField
                    value={option}
                    onChangeText={(text) => setOption(index, text)}
                    placeholder={`Opção ${index + 1}`}
                    maxLength={MAX_WHEEL_OPTION_LENGTH}
                    accessibilityLabel={`Opção ${index + 1}`}
                  />
                </View>
              </View>
            ))}
          </View>

          {existing && (
            <PrimaryButton
              label="Excluir lista"
              variant="danger"
              onPress={() => setConfirmDelete(true)}
            />
          )}
        </ScrollView>

        <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
          {error && (
            <ThemedText type="small" style={{ color: theme.danger }} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          <PrimaryButton label="Salvar lista" onPress={save} />
        </SafeAreaView>
      </KeyboardAvoidingScreen>

      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir lista?"
        message={`A lista "${existing?.name ?? ''}" sai da roleta. Os giros já feitos continuam no histórico.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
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
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  optionNumber: {
    width: 28,
    textAlign: 'right',
  },
  optionField: {
    flex: 1,
    minWidth: 0,
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
