import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, ScreenContent, Spacing } from '@/constants/theme';
import { deleteDictionaryCategory, dictionaryWordsQuery } from '@/db/dictionary-repository';
import { dictionaryWords } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { categoryFromLabel, categoryLabel } from '@/domain/dictionary';
import { useTheme } from '@/hooks/use-theme';

/** Palavras de uma categoria do dicionário (RF-08.2). Tocar numa palavra abre o editor. */
export default function DictionaryCategoryScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { nome } = useLocalSearchParams<{ nome: string }>();
  const category = categoryFromLabel(nome);
  const label = categoryLabel(category);
  const words = useDbQuery(
    () =>
      dictionaryWordsQuery(db)
        .all()
        .filter((w) => w.category === category),
    [dictionaryWords],
    category,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: label }} />
      <ScrollView contentContainerStyle={styles.content}>
        {words.length === 0 && <Notice text="Nenhuma palavra nesta categoria." />}
        {words.map((word) => {
          const details = [
            word.hint ? `Dica: ${word.hint}` : null,
            word.forbidden.length > 0 ? `Proibidas: ${word.forbidden.join(', ')}` : null,
          ].filter(Boolean);
          return (
            <Pressable
              key={word.id}
              accessibilityRole="button"
              accessibilityLabel={`Editar ${word.text}`}
              onPress={() =>
                router.push({ pathname: '/dicionario/palavra', params: { id: String(word.id) } })
              }
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: theme.accentSoft, opacity: pressed ? 0.7 : 1 },
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.onAccentSoft }}>
                {word.text}
              </ThemedText>
              {details.length > 0 && (
                <ThemedText type="small" style={{ color: theme.onAccentSoft }}>
                  {details.join(' · ')}
                </ThemedText>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <PrimaryButton
          label="Adicionar palavras"
          onPress={() =>
            router.push({ pathname: '/dicionario/adicionar', params: { categoria: label } })
          }
        />
        {words.length > 0 && (
          <PrimaryButton
            label="Compartilhar"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/dicionario/compartilhar', params: { categoria: label } })
            }
          />
        )}
        {/* RF-08.9: QR code para categorias pequenas; a tela avisa se não couber. */}
        {words.length > 0 && (
          <PrimaryButton
            label="QR code"
            icon="qrcode"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/dicionario/qr', params: { categoria: label } })
            }
          />
        )}
        {words.length > 0 && (
          <PrimaryButton
            label="Excluir categoria"
            variant="danger"
            onPress={() => setConfirmDelete(true)}
          />
        )}
      </SafeAreaView>
      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir categoria?"
        message={`As ${words.length} palavras de "${label}" serão apagadas.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={() => {
          setConfirmDelete(false);
          deleteDictionaryCategory(db, category);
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
    gap: Spacing.two,
  },
  row: {
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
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
