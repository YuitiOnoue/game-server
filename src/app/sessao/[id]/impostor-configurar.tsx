import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  ImpostorError,
  impostorErrorMessage,
  loadImpostorConfig,
  remainingWordCount,
  saveImpostorConfig,
  startImpostorGameFromBank,
  startImpostorGameFromDictionary,
} from '@/db/impostor-repository';
import { dictionaryWordCount, dictionaryWordsQuery } from '@/db/dictionary-repository';
import { dictionaryDraws, dictionaryWords, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { ALL_CATEGORIES_LABEL, categoriesOf, categoryLabel } from '@/domain/dictionary';
import {
  configErrorMessage,
  formatSeconds,
  MAX_POINTS,
  MAX_TIMER_SECONDS,
  maxImpostors,
  MIN_TIMER_SECONDS,
  participantsOf,
  TIMER_STEP_SECONDS,
  validateConfig,
  type GameLength,
  type ImpostorConfig,
  type VoteMode,
  type WordSource,
} from '@/domain/impostor';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

const LENGTH: SegmentOption<GameLength>[] = [
  { value: 'single', label: 'Rodada única' },
  { value: 'multi', label: 'Várias rodadas' },
];
const SOURCE: SegmentOption<WordSource>[] = [
  { value: 'master', label: 'Mestre' },
  { value: 'players', label: 'Jogadores' },
  { value: 'dictionary', label: 'Dicionário' },
];
/** Valor da escolha "todas as categorias" no seletor (IMP-01.11). */
const ALL = '\u0000todas';
const VOTING: SegmentOption<VoteMode>[] = [
  { value: 'open', label: 'Aberta' },
  { value: 'closed', label: 'Fechada' },
];

/** Configurar a partida de Impostor (IMP-01). Vem preenchida com a última usada (IMP-01.9). */
export default function ImpostorConfigScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const playerIds = players.map((p) => p.id);
  const [config, setConfig] = useState<ImpostorConfig>(() => loadImpostorConfig(db, sessionId));
  const update = (patch: Partial<ImpostorConfig>) => setConfig((c) => ({ ...c, ...patch }));

  const participants = participantsOf(playerIds, config).length;
  const max = maxImpostors(participants);
  const error = validateConfig(config, playerIds);
  const remaining = remainingWordCount(db, sessionId);
  const [startError, setStartError] = useState<string | null>(null);
  // IMP-01.11: categorias do dicionário com palavras que têm dica (RF-08.6).
  const categories = useDbQuery(
    () =>
      categoriesOf(
        dictionaryWordsQuery(db)
          .all()
          .filter((w) => !!w.hint),
      ),
    [dictionaryWords],
  );
  const category =
    config.dictionaryCategory != null &&
    categories.some((c) => c.category === config.dictionaryCategory)
      ? config.dictionaryCategory
      : null;
  const dictionaryCount = useDbQuery(
    () => dictionaryWordCount(db, sessionId, { category, requireHint: true }),
    [dictionaryWords, dictionaryDraws],
    `${sessionId}|${category ?? ''}`,
  );

  const proceed = () => {
    saveImpostorConfig(db, sessionId, { ...config, dictionaryCategory: category });
    const params = { id: String(sessionId) };
    if (config.wordSource === 'dictionary') {
      try {
        const { gameId } = startImpostorGameFromDictionary(db, sessionId);
        router.dismissTo({ pathname: '/sessao/[id]/impostor', params });
        router.push({
          pathname: '/sessao/[id]/impostor-partida',
          params: { ...params, gameId: String(gameId) },
        });
      } catch (e) {
        if (e instanceof ImpostorError) {
          setStartError(impostorErrorMessage(e.code));
          return;
        }
        throw e;
      }
      return;
    }
    if (config.wordSource === 'master') {
      router.push({ pathname: '/sessao/[id]/impostor-palavra', params });
      return;
    }
    // IMP-03.7: sem palavras no banco, primeiro todos escrevem.
    if (remaining === 0) {
      router.push({
        pathname: '/sessao/[id]/impostor-palavras',
        params: { ...params, iniciar: '1' },
      });
      return;
    }
    try {
      const gameId = startImpostorGameFromBank(db, sessionId);
      router.dismissTo({ pathname: '/sessao/[id]/impostor', params });
      router.push({
        pathname: '/sessao/[id]/impostor-partida',
        params: { ...params, gameId: String(gameId) },
      });
    } catch (e) {
      if (e instanceof ImpostorError) {
        setStartError(impostorErrorMessage(e.code));
        return;
      }
      throw e;
    }
  };

  const section = (title: string, children: ReactNode) => (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        {section(
          'Duração',
          <>
            <SegmentedControl
              options={LENGTH}
              value={config.length}
              onChange={(length) => update({ length })}
              accessibilityLabel="Duração do jogo"
            />
            {config.length === 'single' ? (
              <ThemedText type="small" themeColor="textSecondary">
                Uma rodada de dicas e uma votação decidem o jogo, com 1 impostor.
              </ThemedText>
            ) : (
              <>
                <ThemedText type="small" themeColor="textSecondary">
                  Eliminações rodada após rodada até um lado vencer.
                </ThemedText>
                <ThemedText>Impostores</ThemedText>
                <Stepper
                  value={Math.min(config.impostorCount, max)}
                  min={1}
                  max={max}
                  onChange={(impostorCount) => update({ impostorCount })}
                  label="número de impostores"
                />
              </>
            )}
          </>,
        )}

        {section(
          'Quem escreve a palavra',
          <>
            <SegmentedControl
              options={SOURCE}
              value={config.wordSource}
              onChange={(wordSource) => update({ wordSource })}
              accessibilityLabel="Origem da palavra"
            />
            {config.wordSource === 'master' ? (
              <>
                <ThemedText type="small" themeColor="textSecondary">
                  O mestre escreve a palavra e a dica, conduz o jogo e não joga.
                </ThemedText>
                <SegmentedControl
                  options={players.map((p) => ({ value: p.id, label: p.name }))}
                  value={config.masterId ?? undefined}
                  onChange={(masterId) => update({ masterId })}
                  accessibilityLabel="Mestre"
                  wrap
                />
              </>
            ) : config.wordSource === 'dictionary' ? (
              <>
                <ThemedText type="small" themeColor="textSecondary">
                  O app sorteia uma palavra com dica do dicionário, sem repetir na sessão. Todos
                  jogam.
                </ThemedText>
                {categories.length === 0 ? (
                  <ThemedText themeColor="danger">
                    O dicionário não tem palavras com dica. Adicione na tela inicial, em Dicionário.
                  </ThemedText>
                ) : (
                  <>
                    <ThemedText>Categoria</ThemedText>
                    <SegmentedControl
                      options={[
                        { value: ALL, label: ALL_CATEGORIES_LABEL },
                        ...categories.map((c) => ({
                          value: c.category,
                          label: categoryLabel(c.category),
                        })),
                      ]}
                      value={category ?? ALL}
                      onChange={(value) =>
                        update({ dictionaryCategory: value === ALL ? null : value })
                      }
                      accessibilityLabel="Categoria"
                      wrap
                    />
                    <ThemedText type="small" themeColor="textSecondary">
                      {dictionaryCount.remaining === 0
                        ? `Todas as ${dictionaryCount.total} palavras já saíram nesta sessão. Elas voltam a valer.`
                        : `${dictionaryCount.remaining} de ${dictionaryCount.total} ${dictionaryCount.total === 1 ? 'palavra ainda não saiu' : 'palavras ainda não saíram'} nesta sessão.`}
                    </ThemedText>
                  </>
                )}
              </>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Cada jogador escreve uma palavra e uma dica em segredo. O app sorteia uma, e quem a
                escreveu nunca é o impostor.{' '}
                {remaining > 0
                  ? `Há ${remaining} ${remaining === 1 ? 'palavra guardada' : 'palavras guardadas'} na sessão.`
                  : 'Antes da partida, o celular passa por todos para escreverem as palavras.'}
              </ThemedText>
            )}
          </>,
        )}

        {section(
          'Impostor',
          <>
            <CheckboxRow
              label="Impostor recebe a dica"
              checked={config.impostorGetsHint}
              onChange={(impostorGetsHint) => update({ impostorGetsHint })}
            />
            <CheckboxRow
              label="Impostor pode tentar adivinhar a palavra"
              checked={config.impostorCanGuess}
              onChange={(impostorCanGuess) => update({ impostorCanGuess })}
            />
          </>,
        )}

        {section(
          'Votação',
          <>
            <SegmentedControl
              options={VOTING}
              value={config.voting}
              onChange={(voting) => update({ voting })}
              accessibilityLabel="Tipo de votação"
            />
            <ThemedText type="small" themeColor="textSecondary">
              {config.voting === 'open'
                ? 'O grupo vota em voz alta e marca no app quem saiu.'
                : 'O celular passa por quem está no jogo e cada um vota em segredo. Empate: ninguém sai.'}
            </ThemedText>
          </>,
        )}

        {section(
          'Timer da rodada de dicas',
          <>
            <CheckboxRow
              label="Usar timer"
              checked={config.timer.enabled}
              onChange={(enabled) => update({ timer: { ...config.timer, enabled } })}
            />
            {config.timer.enabled && (
              <Stepper
                value={config.timer.seconds}
                min={MIN_TIMER_SECONDS}
                max={MAX_TIMER_SECONDS}
                step={TIMER_STEP_SECONDS}
                format={formatSeconds}
                onChange={(seconds) => update({ timer: { ...config.timer, seconds } })}
                label="duração do timer"
              />
            )}
          </>,
        )}

        {section(
          'Pontos por vitória',
          <>
            <ThemedText>Cada inocente</ThemedText>
            <Stepper
              value={config.points.innocents}
              min={0}
              max={MAX_POINTS}
              onChange={(innocents) => update({ points: { ...config.points, innocents } })}
              label="pontos dos inocentes"
            />
            <ThemedText>Cada impostor</ThemedText>
            <Stepper
              value={config.points.impostors}
              min={0}
              max={MAX_POINTS}
              onChange={(impostors) => update({ points: { ...config.points, impostors } })}
              label="pontos do impostor"
            />
          </>,
        )}

        {error && <ThemedText themeColor="danger">{configErrorMessage[error]}</ThemedText>}
        {startError && <ThemedText themeColor="danger">{startError}</ThemedText>}

        <PrimaryButton
          label={config.wordSource === 'dictionary' ? 'Começar' : 'Continuar'}
          disabled={!!error || (config.wordSource === 'dictionary' && categories.length === 0)}
          onPress={proceed}
        />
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
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
