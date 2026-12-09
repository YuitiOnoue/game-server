import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { dictionaryWordsQuery } from '@/db/dictionary-repository';
import { categoryFromLabel, categoryLabel, exportText } from '@/domain/dictionary';

/**
 * RF-08.5: texto de uma categoria (ou do dicionário inteiro) para mandar a outro
 * celular, que cola em "Adicionar palavras".
 */
export default function DictionaryShareScreen() {
  const db = useDatabase();
  const { categoria } = useLocalSearchParams<{ categoria?: string }>();
  const category = categoria === undefined ? null : categoryFromLabel(categoria);
  const [text] = useState(() =>
    exportText(
      dictionaryWordsQuery(db)
        .all()
        .filter((w) => category == null || w.category === category),
    ),
  );
  const [failed, setFailed] = useState(false);

  const share = async () => {
    try {
      await Share.share({ message: text });
    } catch {
      setFailed(true);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{ title: category == null ? 'Compartilhar tudo' : categoryLabel(category) }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Notice text="No outro celular, abra Dicionário, toque em Adicionar palavras e cole este texto." />
        <TextField
          value={text}
          editable={false}
          multiline
          textAlignVertical="top"
          accessibilityLabel="Texto para compartilhar"
          style={styles.textArea}
        />
        {failed && <Notice text="Não deu para abrir o compartilhamento. Copie o texto acima." />}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton icon={ACTION_ICONS.compartilhar} label="Compartilhar" onPress={share} />
      </ScreenFooter>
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
  textArea: {
    minHeight: 240,
    paddingVertical: Spacing.two,
  },
});
