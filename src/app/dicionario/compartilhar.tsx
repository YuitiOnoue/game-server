import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ScreenContent, Spacing } from '@/constants/theme';
import { dictionaryWordsQuery } from '@/db/dictionary-repository';
import { categoryFromLabel, categoryLabel, exportText } from '@/domain/dictionary';
import { useTheme } from '@/hooks/use-theme';

/**
 * RF-08.5: texto de uma categoria (ou do dicionário inteiro) para mandar a outro
 * celular, que cola em "Adicionar palavras".
 */
export default function DictionaryShareScreen() {
  const theme = useTheme();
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
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <PrimaryButton label="Compartilhar" onPress={share} />
      </SafeAreaView>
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
