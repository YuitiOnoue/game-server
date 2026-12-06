import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ScreenContent, Spacing } from '@/constants/theme';
import { addDictionaryWords, dictionaryWordsQuery } from '@/db/dictionary-repository';
import { dictionaryWords } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import {
  categoriesOf,
  categoryFromLabel,
  MAX_CATEGORY_LENGTH,
  parseBulkText,
  planAdd,
  wordKey,
} from '@/domain/dictionary';
import { useTheme } from '@/hooks/use-theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * RF-08.2: adicionar várias palavras de uma vez, uma por linha. Também serve para
 * importar o texto compartilhado de outro aparelho (RF-08.5) ou lido de um QR code
 * (RF-08.9).
 */
export default function DictionaryAddScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { categoria, texto } = useLocalSearchParams<{ categoria?: string; texto?: string }>();
  const existing = useDbQuery(() => dictionaryWordsQuery(db).all(), [dictionaryWords]);
  const categories = categoriesOf(existing).filter((c) => c.category !== '');
  const [category, setCategory] = useState(() => categoryFromLabel(categoria));
  const [text, setText] = useState(texto ?? '');
  // RF-08.9: o texto lido do QR code chega pelos parâmetros, ao voltar da câmera.
  const [readText, setReadText] = useState(texto);
  if (texto !== readText) {
    setReadText(texto);
    if (texto) setText(texto);
  }

  const plan = useMemo(
    () => planAdd(existing, parseBulkText(text, category)),
    [existing, text, category],
  );
  const selected = categories.find((c) => wordKey(c.category) === wordKey(category))?.category;

  const save = () => {
    addDictionaryWords(db, plan.added);
    router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <FieldLabel>Categoria</FieldLabel>
            <TextField
              value={category}
              onChangeText={setCategory}
              placeholder="Sem categoria"
              maxLength={MAX_CATEGORY_LENGTH}
              accessibilityLabel="Categoria"
            />
            {categories.length > 0 && (
              <SegmentedControl
                options={categories.map((c) => ({ value: c.category, label: c.category }))}
                value={selected}
                onChange={setCategory}
                accessibilityLabel="Categorias existentes"
                wrap
              />
            )}
          </View>

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <FieldLabel>Palavras</FieldLabel>
            <ThemedText type="small" themeColor="textSecondary">
              Uma por linha. Dica e palavras proibidas são opcionais:
            </ThemedText>
            <ThemedText type="smallBold">palavra ; dica ; proibida1, proibida2</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Uma linha que começa com # muda a categoria das linhas de baixo. É assim que vem o
              texto compartilhado de outro celular.
            </ThemedText>
            <TextField
              value={text}
              onChangeText={setText}
              multiline
              textAlignVertical="top"
              autoCapitalize="sentences"
              placeholder={'Cachorro ; Estimação ; latir, osso\nGato'}
              accessibilityLabel="Palavras, uma por linha"
              style={styles.textArea}
            />
            {/* RF-08.9: categoria de outro aparelho pelo QR code. */}
            <PrimaryButton
              label="Ler QR code"
              icon="qrcode-scan"
              variant="secondary"
              size="medium"
              onPress={() => router.push('/dicionario/ler-qr')}
            />
          </View>
        </ScrollView>
        <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
          <ThemedText accessibilityLabel="Prévia">
            {plural(plan.added.length, 'nova', 'novas')}
            {plan.duplicates > 0 && `, ${plural(plan.duplicates, 'repetida', 'repetidas')}`}
          </ThemedText>
          <PrimaryButton label="Salvar" disabled={plan.added.length === 0} onPress={save} />
        </SafeAreaView>
      </KeyboardAvoidingScreen>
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
  textArea: {
    minHeight: 200,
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
