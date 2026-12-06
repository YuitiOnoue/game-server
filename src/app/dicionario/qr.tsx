import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { dictionaryWordsQuery } from '@/db/dictionary-repository';
import { categoryFromLabel, categoryLabel, exportText, fitsInQr } from '@/domain/dictionary';

/**
 * RF-08.9: QR code de uma categoria, com o mesmo texto do "Compartilhar" (RF-08.5).
 * O outro aparelho lê em "Adicionar palavras" > "Ler QR code".
 */
export default function DictionaryQrScreen() {
  const db = useDatabase();
  const { width } = useWindowDimensions();
  const { categoria } = useLocalSearchParams<{ categoria: string }>();
  const category = categoryFromLabel(categoria);
  const label = categoryLabel(category);
  const [words] = useState(() =>
    dictionaryWordsQuery(db)
      .all()
      .filter((w) => w.category === category),
  );
  const text = exportText(words);
  // O código é denso: usa a largura toda da tela.
  const size = Math.min(width, MaxContentWidth) - Spacing.four * 2;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: label }} />
      <ScrollView contentContainerStyle={styles.content}>
        {words.length === 0 ? (
          <Notice text="Nenhuma palavra nesta categoria." />
        ) : fitsInQr(text) ? (
          <>
            <QrCode
              value={text}
              size={size}
              errorCorrectionLevel="L"
              accessibilityLabel={`QR code da categoria ${label}`}
            />
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {words.length} {words.length === 1 ? 'palavra' : 'palavras'}
            </ThemedText>
            <Notice text="No outro celular, abra Dicionário, toque em Adicionar palavras e depois em Ler QR code. Não precisa de internet." />
          </>
        ) : (
          <Notice
            text={`"${label}" tem palavras demais para um QR code. Use Compartilhar, que manda o texto, ou divida a categoria em partes menores.`}
          />
        )}
        <PrimaryButton label="Voltar" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  center: {
    textAlign: 'center',
  },
});
