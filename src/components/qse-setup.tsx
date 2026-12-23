import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { dictionaryWordsQuery } from '@/db/dictionary-repository';
import { startQse } from '@/db/qse-repository';
import { dictionaryWords, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { categoriesOf, categoryLabel, wordKey } from '@/domain/dictionary';
import {
  canOfferQse,
  MIN_QSE_PLAYERS,
  QSE_DEFAULT_CATEGORY,
  QSE_TURN_OPTIONS,
  type QseSource,
  type QseTurnSeconds,
} from '@/domain/quem-sou-eu';
import { useTheme } from '@/hooks/use-theme';

/** Explicação curta do jogo. */
export const QSE_RULES =
  'Cada jogador recebe um personagem que todos veem, menos ele. Na sua vez, ele faz perguntas de sim ou não para descobrir quem é. Quem acerta sai da roda; o último perde.';

const TURN_LABELS: Record<string, string> = {
  null: 'Sem timer',
  30: '30 s',
  60: '1 min',
  120: '2 min',
};

/**
 * QSE-01: de onde vêm os personagens e o timer da vez. Usado na Nova partida e no
 * "Jogar de novo" do jogo.
 */
export function useQseSetup(sessionId: number) {
  const db = useDatabase();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const categories = useDbQuery(
    () => categoriesOf(dictionaryWordsQuery(db).all()),
    [dictionaryWords],
  );
  const [source, setSource] = useState<QseSource>('dicionario');
  const [chosen, setChosen] = useState<string>();
  const [turnSeconds, setTurnSeconds] = useState<QseTurnSeconds>(null);
  const [erro, setErro] = useState<string>();

  const category =
    chosen !== undefined && categories.some((c) => c.category === chosen)
      ? chosen
      : // QSE-01.3: a categoria pode ter outra grafia ("personagens"), que a migração preserva.
        (
          categories.find((c) => wordKey(c.category) === wordKey(QSE_DEFAULT_CATEGORY)) ??
          categories[0]
        )?.category;
  const enough = canOfferQse(players.length);

  /** Começa o jogo; devolve `false` e mostra o aviso se faltarem personagens. */
  const start = () => {
    const result = startQse(db, sessionId, {
      players: players.map((p) => ({ id: p.id, name: p.name })),
      source,
      category: category ?? '',
      turnSeconds,
    });
    setErro(
      result === 'poucosPersonagens'
        ? `A categoria precisa de pelo menos ${players.length} palavras diferentes, uma por jogador.`
        : undefined,
    );
    return result !== 'poucosPersonagens';
  };

  return {
    categories,
    category,
    enough,
    erro,
    source,
    turnSeconds,
    canStart: enough && (source !== 'dicionario' || category !== undefined),
    setSource,
    setTurnSeconds,
    chooseCategory: (value: string) => {
      setChosen(value);
      setErro(undefined);
    },
    start,
  };
}

type QseSetup = ReturnType<typeof useQseSetup>;

export function QseSetupFields({ setup }: { setup: QseSetup }) {
  const theme = useTheme();
  const { categories, category, enough, erro, source, turnSeconds } = setup;
  return (
    <>
      {!enough && (
        <Notice text={`O Quem sou eu? precisa de pelo menos ${MIN_QSE_PLAYERS} jogadores.`} />
      )}

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <SegmentedControl<QseSource>
          label="Personagens"
          accessibilityLabel="Personagens"
          options={[
            {
              value: 'dicionario',
              label: 'Do dicionário',
              description:
                'Cada jogador recebe um personagem diferente. Quando os inéditos acabam, a categoria recomeça.',
            },
            {
              value: 'jogadores',
              label: 'Os jogadores escrevem',
              description: 'Cada um escreve, em segredo, o personagem do seguinte na roda.',
            },
          ]}
          value={source}
          onChange={setup.setSource}
        />
        {source === 'dicionario' &&
          (categories.length === 0 ? (
            <Notice text="O dicionário está vazio. Adicione palavras ou restaure a lista inicial no Dicionário." />
          ) : (
            <SegmentedControl<string>
              label="Categoria"
              accessibilityLabel="Categoria"
              wrap
              options={categories.map((c) => ({
                value: c.category,
                label: categoryLabel(c.category),
              }))}
              value={category}
              onChange={setup.chooseCategory}
            />
          ))}
      </View>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <SegmentedControl<string>
          label="Timer por vez"
          accessibilityLabel="Timer por vez"
          options={QSE_TURN_OPTIONS.map((s) => ({
            value: String(s),
            label: TURN_LABELS[String(s)],
          }))}
          value={String(turnSeconds)}
          onChange={(value) =>
            setup.setTurnSeconds(value === 'null' ? null : (Number(value) as QseTurnSeconds))
          }
        />
      </View>

      {erro && (
        <ThemedText accessibilityRole="alert" themeColor="danger">
          {erro}
        </ThemedText>
      )}
    </>
  );
}

export function QseStartButton({ setup, onStarted }: { setup: QseSetup; onStarted?: () => void }) {
  return (
    <PrimaryButton
      label="Começar Quem sou eu?"
      icon={ACTION_ICONS.comecar}
      disabled={!setup.canStart}
      onPress={() => {
        if (setup.start()) onStarted?.();
      }}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
