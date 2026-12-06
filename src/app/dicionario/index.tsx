import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ScreenContent, Spacing } from '@/constants/theme';
import { dictionaryWordsQuery, restoreDictionarySeed } from '@/db/dictionary-repository';
import { dictionaryWords } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { categoriesOf, categoryLabel } from '@/domain/dictionary';
import { useTheme } from '@/hooks/use-theme';

/** Dicionário de palavras (RF-08), que vale para todas as sessões. */
export default function DictionaryScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const categories = useDbQuery(
    () => categoriesOf(dictionaryWordsQuery(db).all()),
    [dictionaryWords],
  );
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restored, setRestored] = useState<number | null>(null);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Notice text="Palavras para os jogos, com categoria, dica e palavras proibidas. O Impostor sorteia daqui." />
        {categories.length === 0 && <Notice text="O dicionário está vazio." />}
        {categories.map(({ category, count }) => (
          <PrimaryButton
            key={category}
            label={`${categoryLabel(category)} (${count})`}
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/dicionario/categoria',
                params: { nome: categoryLabel(category) },
              })
            }
          />
        ))}
        {restored != null && (
          <Notice
            text={
              restored === 0
                ? 'A lista inicial já estava completa.'
                : `${restored} ${restored === 1 ? 'palavra voltou' : 'palavras voltaram'} da lista inicial.`
            }
          />
        )}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <PrimaryButton
          label="Adicionar palavras"
          onPress={() => router.push('/dicionario/adicionar')}
        />
        {categories.length > 0 && (
          <PrimaryButton
            label="Compartilhar tudo"
            variant="secondary"
            onPress={() => router.push('/dicionario/compartilhar')}
          />
        )}
        <PrimaryButton
          label="Restaurar lista inicial"
          variant="secondary"
          onPress={() => setConfirmRestore(true)}
        />
      </SafeAreaView>
      <ConfirmDialog
        visible={confirmRestore}
        title="Restaurar lista inicial?"
        message="As palavras da lista que vem com o app e que foram apagadas voltam. As suas continuam."
        confirmLabel="Restaurar"
        onConfirm={() => {
          setConfirmRestore(false);
          setRestored(restoreDictionarySeed(db));
        }}
        onCancel={() => setConfirmRestore(false)}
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
