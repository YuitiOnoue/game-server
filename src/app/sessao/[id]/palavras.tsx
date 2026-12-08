import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type ViewInstance } from 'react-native';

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
 * enquanto alguém segura o cartão, com as palavras proibidas se a opção estiver ligada. Serve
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

  // Na web, segurar o dedo abre o menu do navegador e seleciona o texto; o cartão bloqueia
  // os dois para a palavra continuar na tela enquanto o dedo estiver em cima (RF-08.8).
  const holdCard = useRef<ViewInstance>(null);
  const hasDrawn = drawn != null;
  useEffect(() => {
    if (Platform.OS !== 'web' || !hasDrawn) return;
    const node = holdCard.current as unknown as HTMLElement | null;
    const block = (event: Event) => event.preventDefault();
    node?.addEventListener('contextmenu', block);
    return () => node?.removeEventListener('contextmenu', block);
  }, [hasDrawn]);

  const setVisible = (visible: boolean) =>
    setDrawn((current) => current && { ...current, visible });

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

  // Palavra sorteada: escondida, aparece só enquanto alguém segura o cartão.
  if (drawn) {
    const forbidden = showForbidden ? drawn.word.forbidden : [];
    return (
      <ThemedView style={styles.container}>
        <KeepAwake />
        <ScrollView contentContainerStyle={styles.content}>
          {drawn.restarted && (
            <Notice text="Todas as palavras já tinham saído. A lista recomeçou." />
          )}
          {/* RF-08.8: a palavra só aparece enquanto o dedo segura o cartão. */}
          <Pressable
            ref={holdCard}
            accessibilityRole="button"
            accessibilityLabel={drawn.visible ? 'Palavra sorteada' : 'Segure para ver a palavra'}
            accessibilityHint="A palavra some quando você solta."
            accessibilityActions={[{ name: 'activate' }]}
            // Leitor de tela não segura: o toque duplo alterna entre mostrar e esconder.
            onAccessibilityAction={() => setVisible(!drawn.visible)}
            onPressIn={() => setVisible(true)}
            onPressOut={() => setVisible(false)}
            style={[
              styles.revealCard,
              drawn.visible
                ? { backgroundColor: theme.backgroundElement }
                : { backgroundColor: theme.accent },
            ]}>
            {/* O conteúdo não recebe toques: assim o dedo fica sempre no cartão, mesmo com o
                texto trocando por baixo dele, e soltar esconde a palavra (no toque da web). */}
            <View
              style={[
                styles.revealContent,
                drawn.visible ? styles.wordContent : styles.hiddenContent,
              ]}>
              {drawn.visible ? (
                <>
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
                </>
              ) : (
                <>
                  <MaterialCommunityIcons
                    name="eye-outline"
                    size={48}
                    color={theme.onAccent}
                    aria-hidden
                    importantForAccessibility="no-hide-descendants"
                  />
                  <ThemedText type="subtitle" style={[styles.center, { color: theme.onAccent }]}>
                    Segure para ver a palavra
                  </ThemedText>
                  <ThemedText style={[styles.center, { color: theme.onAccent }]}>
                    Ela some quando você solta. Só quem vai jogar olha.
                  </ThemedText>
                </>
              )}
            </View>
          </Pressable>

          <View style={styles.buttons}>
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
        <Notice text="O app sorteia uma palavra e ela fica escondida: só aparece enquanto alguém segura o dedo no cartão. Serve para Mímica, palavra proibida e jogos de descrever." />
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
  revealCard: {
    minHeight: 240,
    padding: Spacing.four,
    borderRadius: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' &&
      ({
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        touchAction: 'none',
      } as object)),
  },
  revealContent: {
    alignItems: 'center',
    pointerEvents: 'none',
  },
  wordContent: {
    gap: Spacing.three,
  },
  hiddenContent: {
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
