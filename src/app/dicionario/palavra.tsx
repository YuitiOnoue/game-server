import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  deleteDictionaryWord,
  dictionaryWordErrorMessage,
  getDictionaryWord,
  updateDictionaryWord,
} from '@/db/dictionary-repository';
import {
  categoryFromLabel,
  MAX_CATEGORY_LENGTH,
  MAX_HINT_LENGTH,
  MAX_WORD_LENGTH,
  splitForbidden,
} from '@/domain/dictionary';
import { useTheme } from '@/hooks/use-theme';

/** Editar ou excluir uma palavra do dicionário (RF-08.2). */
export default function DictionaryWordScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [word] = useState(() => getDictionaryWord(db, Number(id)));
  const [text, setText] = useState(word?.text ?? '');
  const [category, setCategory] = useState(word?.category ?? '');
  const [hint, setHint] = useState(word?.hint ?? '');
  const [forbidden, setForbidden] = useState(word?.forbidden.join(', ') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!word) return <NotFound message="Palavra não encontrada." />;

  const save = () => {
    const result = updateDictionaryWord(db, word.id, {
      text,
      category: categoryFromLabel(category),
      hint,
      forbidden: splitForbidden(forbidden),
    });
    if (result) setError(dictionaryWordErrorMessage[result]);
    else router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <FieldLabel>Palavra</FieldLabel>
            <TextField
              value={text}
              onChangeText={setText}
              maxLength={MAX_WORD_LENGTH}
              accessibilityLabel="Palavra"
            />
            <FieldLabel>Categoria</FieldLabel>
            <TextField
              value={category}
              onChangeText={setCategory}
              placeholder="Sem categoria"
              maxLength={MAX_CATEGORY_LENGTH}
              accessibilityLabel="Categoria"
            />
            <FieldLabel>Dica (opcional)</FieldLabel>
            <TextField
              value={hint}
              onChangeText={setHint}
              maxLength={MAX_HINT_LENGTH}
              accessibilityLabel="Dica"
            />
            <FieldLabel>Palavras proibidas (opcional)</FieldLabel>
            <TextField
              value={forbidden}
              onChangeText={setForbidden}
              placeholder="Separadas por vírgula"
              accessibilityLabel="Palavras proibidas"
            />
          </View>
          {error && <ThemedText themeColor="danger">{error}</ThemedText>}
          <PrimaryButton icon={ACTION_ICONS.salvar} label="Salvar" onPress={save} />
          <PrimaryButton
            icon={ACTION_ICONS.excluir}
            label="Excluir palavra"
            variant="danger"
            onPress={() => setConfirmDelete(true)}
          />
        </ScrollView>
      </KeyboardAvoidingScreen>
      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir palavra?"
        message={`"${word.text}" sai do dicionário.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={() => {
          setConfirmDelete(false);
          deleteDictionaryWord(db, word.id);
          router.back();
        }}
        onCancel={() => setConfirmDelete(false)}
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
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
