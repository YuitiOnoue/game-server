import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CategoryPicker, useWordCategories } from '@/components/category-picker';
import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { Notice } from '@/components/notice';
import { PalavrasDoGrupo } from '@/components/online/palavras-do-grupo';
import { PassPhoneName } from '@/components/pass-phone';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WordSecretCard } from '@/components/word-secret-card';
import { WordsSource } from '@/components/words-source';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { dictionaryWordCount } from '@/db/dictionary-repository';
import { groupWordCount, replaceGroupWords } from '@/db/group-words-repository';
import {
  dictionaryDraws,
  dictionaryWords,
  groupWords as groupWordsTable,
  players,
} from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { drawToolWord } from '@/db/word-draw';
import { availableCategory } from '@/domain/dictionary';
import { groupWordsPerPlayer } from '@/domain/group-words';
import { proximoJogador, type OrigemPalavras, type Sorteio } from '@/domain/online/palavras';
import { usePalavrasSala } from '@/hooks/use-palavras-vez-online';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useShortScreen } from '@/hooks/use-short-screen';
import { useTheme } from '@/hooks/use-theme';
import { palavrasVez } from '@/utils/palavras-vez';

const remainingText = ({ total, remaining }: { total: number; remaining: number }) =>
  remaining === 0
    ? `Todas as ${total} palavras já saíram nesta sessão. O próximo sorteio recomeça a lista.`
    : `${remaining} de ${total} ${total === 1 ? 'palavra ainda não saiu' : 'palavras ainda não saíram'} nesta sessão.`;

/**
 * Utilitário "Palavras" (RF-08.8): sorteia uma palavra do dicionário e a mostra só
 * enquanto alguém segura o cartão, com as palavras proibidas se a opção estiver ligada. Serve
 * para Mímica, palavra proibida e jogos de descrever. Não repete na sessão (RF-08.3). Com a sala
 * online, a palavra vai para o aparelho de quem está na vez (RF-08.12).
 */
export default function WordsScreen() {
  const theme = useTheme();
  const { short, low } = useShortScreen();
  const db = useDatabase();
  const {
    id,
    grupo,
    vez: daPartida,
  } = useLocalSearchParams<{
    id: string;
    grupo?: string;
    /** Jogador da vez na partida que abriu o atalho. */
    vez?: string;
  }>();
  const sessionId = Number(id);
  // RF-08.12: quem volta à tela com uma vez em andamento encontra as mesmas opções.
  const [before] = useState(() => {
    const vez = palavrasVez.getSnapshot();
    return vez?.sessionId === sessionId ? vez.origem : null;
  });
  const fromDictionary = before?.tipo === 'dicionario' ? before : null;
  const [selected, setSelected] = useState<string | null>(fromDictionary?.categoria ?? null);
  const [showForbidden, setShowForbidden] = useState(fromDictionary?.proibidas ?? false);
  const [drawn, setDrawn] = useState<Sorteio | null>(null);
  const [visible, setVisible] = useState(false);
  const [groupSize, setGroupSize] = useState(() =>
    before
      ? before.tipo === 'grupo'
        ? before.porJogador
        : undefined
      : groupWordsPerPlayer(Number(grupo)),
  );
  const [collecting, setCollecting] = useState(false);
  const useGroup = groupSize !== undefined;
  const colors = usePlayerColors(sessionId);
  const participants = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [players],
    sessionId,
  );
  const bank = useDbQuery(() => groupWordCount(db, sessionId), [groupWordsTable], sessionId);

  const categories = useWordCategories();
  // Categoria apagada no meio do caminho volta para "Todas".
  const category = availableCategory(selected, categories);
  const count = useDbQuery(
    () => dictionaryWordCount(db, sessionId, { category }),
    [dictionaryWords, dictionaryDraws],
    `${sessionId}|${category ?? ''}`,
  );

  const origem: OrigemPalavras =
    groupSize !== undefined
      ? { tipo: 'grupo', porJogador: groupSize }
      : { tipo: 'dicionario', categoria: category, proibidas: showForbidden };

  // RF-08.12: `null` no passa e repassa.
  const sala = usePalavrasSala(sessionId);
  const turn = sala?.vez ?? null;
  const [chosen, setChosen] = useState(() => Number(daPartida));
  const turnPlayer = participants.find((p) => p.id === chosen) ?? participants[0];
  const connected = (playerId: number) => !!sala?.conectados.includes(playerId);
  const nameOf = (playerId: number) => participants.find((p) => p.id === playerId)?.name ?? '';

  const draw = () => {
    setVisible(false);
    if (sala && turnPlayer) {
      palavrasVez.comecar(db, {
        sessionId,
        codigo: sala.codigo,
        jogador: turnPlayer.id,
        aqui: !connected(turnPlayer.id),
        origem,
      });
    } else setDrawn(drawToolWord(db, sessionId, origem));
  };
  const next = () => {
    setVisible(false);
    if (turn) palavrasVez.proxima(db, turn.numero);
    else draw();
  };
  const passTurn = () => {
    if (!turn) return;
    // Aberta pela partida, segue a vez dela; senão, a ordem da sessão.
    const fromMatch = Number(daPartida);
    const following = proximoJogador(
      participants.map((p) => p.id),
      turn.jogador,
    );
    setChosen(
      nameOf(fromMatch) && fromMatch !== turn.jogador ? fromMatch : (following ?? turn.jogador),
    );
    palavrasVez.encerrar();
  };

  const startCollection = () => {
    if (groupSize === undefined || !participants.length) return;
    setDrawn(null);
    passTurn();
    setCollecting(true);
  };

  if (collecting && groupSize !== undefined) {
    return (
      <ThemedView style={styles.container}>
        <PalavrasDoGrupo
          sessionId={sessionId}
          participants={participants}
          colors={colors}
          perPlayer={groupSize}
          usarSala={sala !== null}
          onDone={(words) => {
            replaceGroupWords(db, sessionId, words);
            setCollecting(false);
          }}
          onCancel={() => setCollecting(false)}
        />
      </ThemedView>
    );
  }

  // A origem pode ter mudado de tela desde o sorteio: vale a da vez em andamento.
  const fromGroup = turn ? turn.origem.tipo === 'grupo' : useGroup;
  const remaining = fromGroup ? `Palavras restantes: ${bank.remaining}` : remainingText(count);

  // RF-08.12: a palavra está no aparelho da pessoa; aqui, só de quem é a vez.
  if (sala && turn && !turn.aqui && turn.jogador !== sala.hostId) {
    const name = nameOf(turn.jogador);
    return (
      <ThemedView style={styles.container}>
        <KeepAwake />
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
            A palavra está no celular de{' '}
            <InlinePlayerName name={name} color={colors[turn.jogador]} />
          </ThemedText>
          <ThemedText style={styles.center} accessibilityLiveRegion="polite">
            {!connected(turn.jogador)
              ? `${name} está sem conexão. A palavra continua lá quando voltar.`
              : turn.acabou
                ? 'É a última palavra do grupo.'
                : `${name} pode sortear a próxima sem passar a vez.`}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {remaining}
          </ThemedText>
          <PrimaryButton
            label="Mostrar neste celular"
            icon={ACTION_ICONS.mostrarNesteCelular}
            variant="secondary"
            onPress={() => {
              setVisible(false);
              palavrasVez.mostrarAqui();
            }}
          />
        </ScrollView>
        <ScreenFooter>
          <PrimaryButton
            label="Passar a vez"
            icon="arrow-right-circle-outline"
            onPress={passTurn}
          />
        </ScreenFooter>
      </ThemedView>
    );
  }

  // Palavra sorteada: escondida, aparece só enquanto alguém segura o cartão.
  const shown = sala ? turn : drawn;
  if (shown) {
    return (
      <ThemedView style={styles.container}>
        <KeepAwake />
        <ScrollView contentContainerStyle={[styles.content, short && styles.contentShort]}>
          {shown.recomecou && (
            <Notice text="Todas as palavras já tinham saído. A lista recomeçou." />
          )}
          {/* RF-08.8: a palavra só aparece enquanto o dedo segura o cartão. */}
          <View style={[styles.shown, short && styles.shownShort, low && styles.sideBySide]}>
            {turn && (
              <View style={[styles.who, low && styles.whoSide]}>
                <PassPhoneName
                  name={nameOf(turn.jogador)}
                  color={colors[turn.jogador]}
                  own={turn.jogador === sala?.hostId}
                  compact={short}
                />
              </View>
            )}
            <View style={low && styles.cardSide}>
              <WordSecretCard
                word={shown.palavra}
                visible={visible}
                onChange={setVisible}
                slot={turn ? `palavras:${turn.numero}` : undefined}
              />
            </View>
          </View>

          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {remaining}
          </ThemedText>
          {turn ? (
            <PrimaryButton
              label="Passar a vez"
              icon="arrow-right-circle-outline"
              variant="secondary"
              onPress={passTurn}
            />
          ) : (
            <PrimaryButton
              label={useGroup ? 'Voltar às opções' : 'Mudar categoria'}
              icon="tune-variant"
              variant="secondary"
              onPress={() => setDrawn(null)}
            />
          )}
        </ScrollView>
        <ScreenFooter>
          {/* RF-08.8: deslizar, para um toque sem querer não descartar a palavra em jogo. */}
          {fromGroup && bank.remaining === 0 ? (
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
              onReveal={next}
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
        {sala && turnPlayer && (
          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <SegmentedControl<number>
              label="De quem é a vez"
              accessibilityLabel="De quem é a vez"
              wrap
              options={participants.map((p) => ({
                value: p.id,
                label: p.name,
                markerColor: colors[p.id],
                description:
                  p.id !== sala.hostId && connected(p.id)
                    ? `A palavra vai só para o celular de ${p.name}.`
                    : 'A palavra aparece neste celular.',
              }))}
              value={turnPlayer.id}
              onChange={setChosen}
            />
          </View>
        )}
        {useGroup ? (
          <Notice
            text={
              participants.length === 0
                ? 'Adicione jogadores à sessão para escrever palavras.'
                : bank.remaining > 0
                  ? `Palavras restantes: ${bank.remaining}`
                  : sala
                    ? 'Quem está na sala escreve no próprio celular. Este celular passa pelos outros.'
                    : 'Passe o celular para que cada jogador escreva suas palavras em segredo.'
            }
          />
        ) : categories.length > 0 ? (
          <>
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <CategoryPicker
                allowAll
                categories={categories}
                value={category}
                onChange={setSelected}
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
  contentShort: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  shown: {
    gap: Spacing.four,
  },
  shownShort: {
    gap: Spacing.two,
  },
  /** Celular deitado: o nome de quem está na vez fica ao lado do cartão. */
  sideBySide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  whoSide: {
    flex: 2,
  },
  cardSide: {
    flex: 3,
  },
  who: {
    alignItems: 'center',
    gap: Spacing.two,
  },
});
