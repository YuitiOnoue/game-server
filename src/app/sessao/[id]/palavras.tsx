import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { GroupWordEntry } from '@/components/group-word-entry';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WordsSource } from '@/components/words-source';
import { UTILITY_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  dictionaryWordCount,
  dictionaryWordsQuery,
  drawDictionaryWord,
  type DictionaryWord,
} from '@/db/dictionary-repository';
import { drawGroupWord, groupWordCount, replaceGroupWords } from '@/db/group-words-repository';
import {
  dictionaryDraws,
  dictionaryWords,
  groupWords as groupWordsTable,
  players,
} from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { ALL_CATEGORIES_LABEL, categoriesOf, categoryLabel } from '@/domain/dictionary';
import { groupWordsPerPlayer } from '@/domain/group-words';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/** Valor da opção "Todas (aleatório)" no seletor (nenhuma categoria tem esse nome). */
const ALL = '\u0000todas';

type Drawn = {
  text: string;
  dictionary?: DictionaryWord;
  restarted?: boolean;
  visible: boolean;
};

type Collection = {
  perPlayer: number;
  participants: { id: number; name: string }[];
  words: string[];
};

const remainingText = ({ total, remaining }: { total: number; remaining: number }) =>
  remaining === 0
    ? `Todas as ${total} palavras já saíram nesta sessão. O próximo sorteio recomeça a lista.`
    : `${remaining} de ${total} ${total === 1 ? 'palavra ainda não saiu' : 'palavras ainda não saíram'} nesta sessão.`;

/** O que o leitor de tela lê com a palavra à mostra: o rótulo do cartão cobre o texto dele. */
const wordAccessibilityLabel = (
  word: DictionaryWord,
  forbidden: string[],
  showForbidden: boolean,
) =>
  [
    `Palavra sorteada: ${word.text}.`,
    `Categoria: ${categoryLabel(word.category)}.`,
    forbidden.length > 0 && `Não pode falar: ${forbidden.join(', ')}.`,
    showForbidden && forbidden.length === 0 && 'Esta palavra não tem palavras proibidas.',
  ]
    .filter(Boolean)
    .join(' ');

/**
 * Utilitário "Palavras" (RF-08.8): sorteia uma palavra do dicionário e a mostra só
 * enquanto alguém segura o cartão, com as palavras proibidas se a opção estiver ligada. Serve
 * para Mímica, palavra proibida e jogos de descrever. Não repete na sessão (RF-08.3).
 */
export default function WordsScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id, grupo } = useLocalSearchParams<{ id: string; grupo?: string }>();
  const sessionId = Number(id);
  const [selected, setSelected] = useState<string | null>(null);
  const [showForbidden, setShowForbidden] = useState(false);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [groupSize, setGroupSize] = useState(() => groupWordsPerPlayer(Number(grupo)));
  const [collection, setCollection] = useState<Collection | null>(null);
  const useGroup = groupSize !== undefined;
  const colors = usePlayerColors(sessionId);
  const participants = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [players],
    sessionId,
  );
  const bank = useDbQuery(() => groupWordCount(db, sessionId), [groupWordsTable], sessionId);
  useHideSecret(() => setDrawn((current) => current && { ...current, visible: false }));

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

  // Toque de dedo ou de tecla em andamento: o "toque" que vem depois de soltar não alterna
  // a palavra. Sem dedo antes (leitor de tela na web), o toque alterna (RF-08.8).
  const holding = useRef(false);

  const setVisible = (visible: boolean) =>
    setDrawn((current) => current && { ...current, visible });

  const draw = () => {
    if (useGroup) {
      const text = drawGroupWord(db, sessionId);
      setDrawn(text === null ? null : { text, visible: false });
      return;
    }
    const result = drawDictionaryWord(db, sessionId, { category });
    setDrawn(
      result && {
        text: result.word.text,
        dictionary: result.word,
        restarted: result.restarted,
        visible: false,
      },
    );
  };

  const startCollection = () => {
    if (groupSize === undefined || !participants.length) return;
    setDrawn(null);
    setCollection({ perPlayer: groupSize, participants, words: [] });
  };

  if (collection) {
    const writer =
      collection.participants[Math.floor(collection.words.length / collection.perPlayer)];
    const save = (words: string[]) => {
      const combined = [...collection.words, ...words];
      if (combined.length === collection.participants.length * collection.perPlayer) {
        replaceGroupWords(db, sessionId, combined);
        setCollection(null);
      } else {
        setCollection({ ...collection, words: combined });
      }
    };
    return (
      <ThemedView style={styles.container}>
        <GroupWordEntry
          key={writer.id}
          name={writer.name}
          color={colors[writer.id]}
          count={collection.perPlayer}
          previous={collection.words}
          onSave={save}
          onCancel={() => setCollection(null)}
        />
      </ThemedView>
    );
  }

  // Palavra sorteada: escondida, aparece só enquanto alguém segura o cartão.
  if (drawn) {
    const forbidden = showForbidden ? (drawn.dictionary?.forbidden ?? []) : [];
    return (
      <ThemedView style={styles.container}>
        <KeepAwake />
        <ScrollView contentContainerStyle={styles.content}>
          {drawn.restarted && (
            <Notice text="Todas as palavras já tinham saído. A lista recomeçou." />
          )}
          {/* RF-08.8: a palavra só aparece enquanto o dedo segura o cartão. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              drawn.visible
                ? drawn.dictionary
                  ? wordAccessibilityLabel(drawn.dictionary, forbidden, showForbidden)
                  : `Palavra sorteada: ${drawn.text}.`
                : 'Segure para ver a palavra'
            }
            accessibilityHint={
              drawn.visible
                ? 'Toque duas vezes para esconder a palavra.'
                : 'A palavra aparece enquanto você segura. Com leitor de tela, toque duas vezes.'
            }
            // Leitor de tela não segura: no app, o toque duplo chega como "activate" e
            // alterna entre mostrar e esconder.
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'activate') setVisible(!drawn.visible);
            }}
            onPressIn={() => {
              holding.current = true;
              setVisible(true);
            }}
            onPressOut={() => setVisible(false)}
            // Na web, o leitor de tela manda só o clique, sem dedo antes: alterna.
            onPress={() => {
              if (holding.current) holding.current = false;
              else setVisible(!drawn.visible);
            }}
            // Com onLongPress, a versão web bloqueia o menu de contexto do toque longo e não
            // cancela o toque por causa dele; sem isso a palavra sumia no meio do toque.
            // Depois de um toque longo não vem onPress, então o aviso de dedo zera aqui.
            onLongPress={() => {
              holding.current = false;
            }}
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
                  {drawn.dictionary && (
                    <ThemedText type="small" themeColor="textSecondary">
                      {categoryLabel(drawn.dictionary.category)}
                    </ThemedText>
                  )}
                  <ThemedText type="title" style={styles.center} accessibilityRole="header">
                    {drawn.text}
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
                  {drawn.dictionary && showForbidden && forbidden.length === 0 && (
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

          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {useGroup ? `Palavras restantes: ${bank.remaining}` : remainingText(count)}
          </ThemedText>
          <PrimaryButton
            label={useGroup ? 'Voltar às opções' : 'Mudar categoria'}
            icon="tune-variant"
            variant="secondary"
            onPress={() => setDrawn(null)}
          />
        </ScrollView>
        <ScreenFooter>
          {/* RF-08.8: deslizar, para um toque sem querer não descartar a palavra em jogo. */}
          {useGroup && bank.remaining === 0 ? (
            <PrimaryButton
              label="Nova rodada de palavras"
              icon="restart"
              onPress={startCollection}
              disabled={!participants.length}
            />
          ) : (
            <SwipeToReveal
              label="Deslize para a próxima palavra"
              actionLabel="Próxima palavra"
              hint="Arraste até o fim para sortear outra palavra"
              onReveal={draw}
            />
          )}
        </ScreenFooter>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <WordsSource groupWords={groupSize} onChange={setGroupSize} />
        </View>
        {useGroup ? (
          <Notice
            text={
              participants.length === 0
                ? 'Adicione jogadores à sessão para escrever palavras.'
                : bank.remaining > 0
                  ? `Palavras restantes: ${bank.remaining}`
                  : 'Passe o celular para que cada jogador escreva suas palavras em segredo.'
            }
          />
        ) : categories.length > 0 ? (
          <>
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <SegmentedControl
                label="Categoria"
                options={[
                  { value: ALL, label: ALL_CATEGORIES_LABEL },
                  ...categories.map((c) => ({
                    value: c.category,
                    label: categoryLabel(c.category),
                  })),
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
          </>
        ) : (
          <Notice text="O dicionário está vazio. Adicione palavras em Dicionário, no fim da aba Ferramentas." />
        )}
      </ScrollView>
      <ScreenFooter>
        {useGroup && bank.remaining === 0 ? (
          <PrimaryButton
            label={bank.total > 0 ? 'Nova rodada de palavras' : 'Escrever palavras'}
            icon={UTILITY_ICONS.palavras}
            onPress={startCollection}
            disabled={!participants.length}
          />
        ) : (
          <PrimaryButton
            label="Sortear palavra"
            icon={UTILITY_ICONS.palavras}
            onPress={draw}
            disabled={!useGroup && count.total === 0}
          />
        )}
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
});
