import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UTILITY_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  dictionaryWordCount,
  dictionaryWordsQuery,
  drawDictionaryWord,
  type DictionaryWord,
} from '@/db/dictionary-repository';
import { dictionaryDraws, dictionaryWords } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { ALL_CATEGORIES_LABEL, categoriesOf, categoryLabel } from '@/domain/dictionary';
import { useTheme } from '@/hooks/use-theme';

/** Valor da opção "Todas (aleatório)" no seletor (nenhuma categoria tem esse nome). */
const ALL = '\u0000todas';

type Drawn = { word: DictionaryWord; restarted: boolean; visible: boolean };

const remainingText = ({ total, remaining }: { total: number; remaining: number }) =>
  remaining === 0
    ? `Todas as ${total} palavras já saíram nesta sessão. O próximo sorteio recomeça a lista.`
    : `${remaining} de ${total} ${total === 1 ? 'palavra ainda não saiu' : 'palavras ainda não saíram'} nesta sessão.`;

/**
 * Utilitário "Palavras" (RF-08.8): sorteia uma palavra do dicionário e a mostra só
 * para quem toca na tela, com as palavras proibidas se a opção estiver ligada. Serve
 * para Mímica, palavra proibida e jogos de descrever. Não repete na sessão (RF-08.3).
 */
export default function WordsScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const [selected, setSelected] = useState<string | null>(null);
  const [showForbidden, setShowForbidden] = useState(false);
  const [drawn, setDrawn] = useState<Drawn | null>(null);

  const categories = useDbQuery(
    () => categoriesOf(dictionaryWordsQuery(db).all()),
    [dictionaryWords],
  );
  // Categoria apagada no meio do caminho volta para "Todas".
  const category =
    selected != null && categories.some((c) => c.category === selected) ? selected : null;
  const count = useDbQuery(
    () => dictionaryWordCount(db, sessionId, { category }),
    [dictionaryWords, dictionaryDraws],
    `${sessionId}|${category ?? ''}`,
  );

  const draw = () => {
    const result = drawDictionaryWord(db, sessionId, { category });
    setDrawn(result && { ...result, visible: false });
  };

  if (categories.length === 0) {
    return (
      <ThemedView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <Notice text="O dicionário está vazio. Adicione palavras na tela inicial, em Dicionário." />
        </ScrollView>
      </ThemedView>
    );
  }

  // Palavra sorteada: escondida até alguém tocar, para só quem vai jogar ver.
  if (drawn) {
    const forbidden = showForbidden ? drawn.word.forbidden : [];
    return (
      <ThemedView style={styles.container}>
        <KeepAwake />
        <ScrollView contentContainerStyle={styles.content}>
          {drawn.restarted && (
            <Notice text="Todas as palavras já tinham saído. A lista recomeçou." />
          )}
          {drawn.visible ? (
            <View
              style={[styles.wordCard, { backgroundColor: theme.backgroundElement }]}
              accessibilityLabel="Palavra sorteada">
              <ThemedText type="small" themeColor="textSecondary">
                {categoryLabel(drawn.word.category)}
              </ThemedText>
              <ThemedText type="title" style={styles.center} accessibilityRole="header">
                {drawn.word.text}
              </ThemedText>
              {forbidden.length > 0 && (
                <View style={styles.forbidden}>
                  <ThemedText type="smallBold" style={{ color: theme.danger }}>
                    Não pode falar:
                  </ThemedText>
                  <ThemedText style={[styles.center, styles.forbiddenWords]}>
                    {forbidden.join(' · ')}
                  </ThemedText>
                </View>
              )}
              {showForbidden && forbidden.length === 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  Esta palavra não tem palavras proibidas.
                </ThemedText>
              )}
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Toque para ver a palavra"
              onPress={() => setDrawn({ ...drawn, visible: true })}
              style={({ pressed }) => [
                styles.hiddenCard,
                { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 },
              ]}>
              <MaterialCommunityIcons
                name="eye-outline"
                size={48}
                color={theme.onAccent}
                aria-hidden
                importantForAccessibility="no-hide-descendants"
              />
              <ThemedText type="subtitle" style={[styles.center, { color: theme.onAccent }]}>
                Toque para ver a palavra
              </ThemedText>
              <ThemedText style={[styles.center, { color: theme.onAccent }]}>
                Só quem vai jogar olha.
              </ThemedText>
            </Pressable>
          )}

          <View style={styles.buttons}>
            {drawn.visible && (
              <PrimaryButton
                label="Esconder"
                icon="eye-off-outline"
                variant="secondary"
                onPress={() => setDrawn({ ...drawn, visible: false })}
              />
            )}
            <PrimaryButton label="Próxima palavra" icon={UTILITY_ICONS.palavras} onPress={draw} />
            <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
              {remainingText(count)}
            </ThemedText>
            <PrimaryButton
              label="Mudar categoria"
              icon="tune-variant"
              variant="secondary"
              onPress={() => setDrawn(null)}
            />
          </View>
        </ScrollView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <SegmentedControl
            label="Categoria"
            options={[
              { value: ALL, label: ALL_CATEGORIES_LABEL },
              ...categories.map((c) => ({ value: c.category, label: categoryLabel(c.category) })),
            ]}
            value={category ?? ALL}
            onChange={(value) => setSelected(value === ALL ? null : value)}
            accessibilityLabel="Categoria"
            wrap
          />
          <ThemedText type="small" themeColor="textSecondary">
            {remainingText(count)}
          </ThemedText>
        </View>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <CheckboxRow
            label="Mostrar palavras proibidas"
            checked={showForbidden}
            onChange={setShowForbidden}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Para o jogo da palavra proibida: quem descreve não pode falar essas palavras.
          </ThemedText>
        </View>
        <Notice text="O app sorteia uma palavra e ela fica escondida até alguém tocar na tela. Serve para Mímica, palavra proibida e jogos de descrever." />
        <PrimaryButton label="Sortear palavra" icon={UTILITY_ICONS.palavras} onPress={draw} />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.four,
    paddingBottom: Spacing.five,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  wordCard: {
    minHeight: 240,
    padding: Spacing.four,
    borderRadius: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  hiddenCard: {
    minHeight: 240,
    padding: Spacing.four,
    borderRadius: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  forbidden: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  forbiddenWords: {
    fontSize: 22,
    lineHeight: 30,
  },
  buttons: {
    gap: Spacing.three,
  },
});
