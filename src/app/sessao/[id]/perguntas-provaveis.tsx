import { router, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { ListRow } from '@/components/list-row';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { mostLikelyQuestionsQuery } from '@/db/quem-e-mais-provavel-repository';
import { mostLikelyQuestions } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';

export default function MostLikelyBankScreen() {
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const questions = useDbQuery(() => mostLikelyQuestionsQuery(db).all(), [mostLikelyQuestions]);
  const open = (questionId?: number) =>
    router.push({
      pathname: '/sessao/[id]/editar-pergunta-provavel',
      params: { id, ...(questionId !== undefined && { pergunta: String(questionId) }) },
    });
  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={questions}
        keyExtractor={(q) => String(q.id)}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          <Notice text="Você ainda não tem perguntas próprias. Toque em “Nova pergunta” para criar a primeira." />
        }
        renderItem={({ item }) => <ListRow title={item.text} onPress={() => open(item.id)} />}
      />
      <ScreenFooter>
        <PrimaryButton label="Nova pergunta" icon={ACTION_ICONS.criar} onPress={() => open()} />
      </ScreenFooter>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.two },
});
