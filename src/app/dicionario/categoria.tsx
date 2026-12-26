import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { ListRow } from '@/components/list-row';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { deleteDictionaryCategory, dictionaryWordsQuery } from '@/db/dictionary-repository';
import { dictionaryWords } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { categoryFromLabel, categoryLabel } from '@/domain/dictionary';

/** Palavras de uma categoria do dicionário (RF-08.2). Tocar numa palavra abre o editor. */
export default function DictionaryCategoryScreen() {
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
            <ListRow
              key={word.id}
              title={word.text}
              detail={details.join(' · ')}
              accessibilityLabel={`Editar ${word.text}`}
              onPress={() =>
                router.push({ pathname: '/dicionario/palavra', params: { id: String(word.id) } })
              }
            />
          );
        })}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          icon={ACTION_ICONS.criar}
          label="Adicionar palavras"
          onPress={() =>
            router.push({ pathname: '/dicionario/adicionar', params: { categoria: label } })
          }
        />
        {words.length > 0 && (
          <PrimaryButton
            icon={ACTION_ICONS.compartilhar}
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
            icon={ACTION_ICONS.qrCode}
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/dicionario/qr', params: { categoria: label } })
            }
          />
        )}
        {words.length > 0 && (
          <PrimaryButton
            icon={ACTION_ICONS.excluir}
            label="Excluir categoria"
            variant="danger"
            onPress={() => setConfirmDelete(true)}
          />
        )}
      </ScreenFooter>
      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir categoria?"
        message={
          words.length === 1
            ? `A única palavra de “${label}” será apagada.`
            : `As ${words.length} palavras de “${label}” serão apagadas.`
        }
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
});
