import { StyleSheet, View } from 'react-native';

import { SecretCard } from '@/components/secret-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { categoryLabel } from '@/domain/dictionary';
import type { PalavraSorteada } from '@/domain/online/palavras';

/** O que o leitor de tela lê com a palavra à mostra: o rótulo do cartão cobre o texto dele. */
const wordAccessibilityLabel = ({ texto, categoria, proibidas }: PalavraSorteada) =>
  [
    `Palavra sorteada: ${texto}.`,
    categoria !== undefined && `Categoria: ${categoryLabel(categoria)}.`,
    !!proibidas?.length && `Não pode falar: ${proibidas.join(', ')}.`,
    proibidas?.length === 0 && 'Esta palavra não tem palavras proibidas.',
  ]
    .filter(Boolean)
    .join(' ');

/** RF-08.8: a palavra sorteada, que só aparece enquanto o dedo segura o cartão. */
export function WordSecretCard({
  word,
  visible,
  onChange,
  note = 'Ela some quando você solta. Só quem vai jogar olha.',
}: {
  word: PalavraSorteada;
  visible: boolean;
  onChange: (visible: boolean) => void;
  note?: string;
}) {
  const { texto, categoria, proibidas } = word;
  return (
    <SecretCard
      visible={visible}
      onChange={onChange}
      prompt="Segure para ver a palavra"
      note={note}
      visibleLabel={wordAccessibilityLabel(word)}>
      {categoria !== undefined && (
        <ThemedText type="small" themeColor="textSecondary">
          {categoryLabel(categoria)}
        </ThemedText>
      )}
      <ThemedText type="title" style={styles.center} accessibilityRole="header">
        {texto}
      </ThemedText>
      {!!proibidas?.length && (
        <View style={styles.forbidden}>
          <ThemedText type="smallBold" themeColor="danger">
            Não pode falar:
          </ThemedText>
          <ThemedText style={[styles.center, styles.forbiddenWords]}>
            {proibidas.join(' · ')}
          </ThemedText>
        </View>
      )}
      {proibidas?.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          Esta palavra não tem palavras proibidas.
        </ThemedText>
      )}
    </SecretCard>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  forbidden: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  forbiddenWords: {
    fontSize: 22,
    lineHeight: 30,
  },
});
