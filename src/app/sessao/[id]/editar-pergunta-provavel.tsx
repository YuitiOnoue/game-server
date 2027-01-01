import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Card } from '@/components/card';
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
import {
  deleteMostLikelyQuestion,
  mostLikelyQuestionsQuery,
  writeMostLikelyQuestion,
} from '@/db/quem-e-mais-provavel-repository';
import {
  cleanMostLikelyQuestion,
  MAX_MOST_LIKELY_QUESTION_LENGTH,
} from '@/domain/quem-e-mais-provavel';
import { useConfirmLeave } from '@/hooks/use-confirm-leave';

export default function EditMostLikelyQuestionScreen() {
  const db = useDatabase();
  const { pergunta } = useLocalSearchParams<{ pergunta?: string }>();
  const [item] = useState(() =>
    pergunta
      ? mostLikelyQuestionsQuery(db)
          .all()
          .find((q) => q.id === Number(pergunta))
      : undefined,
  );
  const [text, setText] = useState(item?.text ?? '');
  const [error, setError] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { dialog, leave } = useConfirmLeave(text.trim() !== (item?.text ?? ''));
  if (pergunta && !item) return <NotFound message="Pergunta não encontrada." />;
  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card>
            <FieldLabel>Pergunta</FieldLabel>
            <TextField
              accessibilityLabel="Pergunta"
              placeholder="Ex.: perder o voo"
              value={text}
              maxLength={MAX_MOST_LIKELY_QUESTION_LENGTH}
              onChangeText={(value) => {
                setText(value);
                setError(false);
              }}
            />
            {error && (
              <ThemedText type="small" accessibilityRole="alert" themeColor="danger">
                Essa pergunta já existe no banco.
              </ThemedText>
            )}
          </Card>
          {item && (
            <PrimaryButton
              label="Excluir pergunta"
              icon={ACTION_ICONS.excluir}
              variant="danger"
              onPress={() => setConfirm(true)}
            />
          )}
        </ScrollView>
        <ScreenFooter>
          <PrimaryButton
            label={item ? 'Salvar' : 'Criar pergunta'}
            icon={item ? ACTION_ICONS.salvar : ACTION_ICONS.criar}
            disabled={!cleanMostLikelyQuestion(text)}
            onPress={() => {
              if (writeMostLikelyQuestion(db, text, item?.id)) leave(() => router.back());
              else setError(true);
            }}
          />
        </ScreenFooter>
      </KeyboardAvoidingScreen>
      <ConfirmDialog
        visible={confirm}
        title="Excluir pergunta?"
        message="A pergunta sai do banco. Os resultados anteriores preservam o texto."
        confirmLabel="Excluir"
        tone="danger"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          if (item) deleteMostLikelyQuestion(db, item.id);
          leave(() => router.back());
        }}
      />
      {dialog}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.three },
});
