import { useState } from 'react';

import { Card } from '@/components/card';
import { CategoryPicker, useWordCategories } from '@/components/category-picker';
import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { DurationStepper } from '@/components/duration-stepper';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { OriginControl } from '@/components/words-source';
import { ACTION_ICONS } from '@/constants/icons';
import { startQse } from '@/db/qse-repository';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { wordKey } from '@/domain/dictionary';
import {
  canOfferPodium,
  canOfferQse,
  MIN_QSE_PLAYERS,
  QSE_DEFAULT_CATEGORY,
  QSE_DEFAULT_TURN_SECONDS,
  type QseFinish,
  type QseRecipient,
  type QseSource,
  type QseTurnSeconds,
} from '@/domain/quem-sou-eu';

/** Explicação curta do jogo. */
/**
 * QSE-01: origem dos personagens, destinatário, timer da vez e condição de fim.
 * Usado na Partida offline, na online e no "Jogar de novo" (QSE-05.2).
 */
export function useQseSetup(
  sessionId: number,
  {
    oneDevice,
    lastSource = 'jogadores',
    lastRecipient = 'hidden',
    lastFinish = 'podio',
    lastTurnSeconds = QSE_DEFAULT_TURN_SECONDS,
  }: {
    oneDevice: boolean;
    lastSource?: QseSource;
    lastRecipient?: QseRecipient;
    lastFinish?: QseFinish;
    lastTurnSeconds?: QseTurnSeconds;
  },
) {
  const db = useDatabase();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const categories = useWordCategories();
  const [source, setSource] = useState(lastSource);
  const [recipient, setRecipient] = useState(lastRecipient);
  const [chosen, setChosen] = useState<string>();
  const [timerOn, setTimerOn] = useState(lastTurnSeconds !== null);
  /** Continua guardado com o timer desligado, para voltar igual ao ligar de novo. */
  const [seconds, setSeconds] = useState(lastTurnSeconds ?? QSE_DEFAULT_TURN_SECONDS);
  const [finish, setFinish] = useState(lastFinish);
  const [showWritten, setShowWritten] = useState(true);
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
      turnSeconds: timerOn ? seconds : null,
      finish,
      oneDevice,
      showWritten,
      recipient,
    });
    setErro(
      result === 'poucosPersonagens'
        ? `Escolha uma categoria com pelo menos ${players.length} palavras diferentes.`
        : undefined,
    );
    return result !== 'poucosPersonagens';
  };

  return {
    categories,
    category,
    enough,
    erro,
    finish,
    podium: canOfferPodium(players.length),
    recipient,
    showWritten,
    source,
    timerOn,
    seconds,
    canStart: enough && (source !== 'dicionario' || category !== undefined),
    setSource,
    setRecipient,
    setFinish,
    setShowWritten,
    setTimerOn,
    setSeconds,
    chooseCategory: (value: string) => {
      setChosen(value);
      setErro(undefined);
    },
    start,
  };
}

type QseSetup = ReturnType<typeof useQseSetup>;

export function QseSetupFields({ setup }: { setup: QseSetup }) {
  const { categories, category, enough, erro, finish, podium, recipient, source } = setup;
  return (
    <>
      {!enough && (
        <Notice text={`O Quem sou eu? precisa de pelo menos ${MIN_QSE_PLAYERS} jogadores.`} />
      )}

      <Card>
        <OriginControl<QseSource>
          label="De onde vêm os personagens"
          groupLabel="Escritos pelo grupo"
          dictionary="dicionario"
          group="jogadores"
          descriptions={{
            dicionario:
              'Cada jogador recebe um personagem diferente. Quando os inéditos acabam, a categoria recomeça.',
            jogadores: 'Cada jogador escreve um personagem em segredo.',
          }}
          value={source}
          onChange={setup.setSource}
        />
        {source === 'dicionario' &&
          (categories.length === 0 ? (
            <Notice text="O dicionário está vazio. Adicione palavras ou restaure a lista inicial no Dicionário." />
          ) : (
            <CategoryPicker
              categories={categories}
              value={category}
              onChange={setup.chooseCategory}
            />
          ))}
        {source === 'jogadores' && (
          <>
            <SegmentedControl<QseRecipient>
              label="Para quem você escreve"
              accessibilityLabel="Para quem você escreve"
              options={[
                {
                  value: 'hidden',
                  label: 'Surpresa',
                  description:
                    'O app sorteia quem recebe cada personagem e só revela na distribuição.',
                },
                {
                  value: 'random',
                  label: 'Sorteado',
                  description:
                    'O app sorteia uma pessoa e mostra o nome dela enquanto você escreve.',
                },
                {
                  value: 'order',
                  label: 'Ordem da sala',
                  description: 'Cada um escreve para o próximo da lista e vê o nome dele.',
                },
              ]}
              value={recipient}
              onChange={setup.setRecipient}
            />
            {recipient !== 'hidden' && (
              <>
                <CheckboxRow
                  label="Mostrar os personagens já escolhidos"
                  checked={setup.showWritten}
                  onChange={setup.setShowWritten}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  Quem escreve vê os dos outros, para não repetir. O próprio fica escondido.
                </ThemedText>
              </>
            )}
          </>
        )}
      </Card>

      <Card>
        <CheckboxRow
          label="Usar timer por vez"
          checked={setup.timerOn}
          onChange={setup.setTimerOn}
        />
        {setup.timerOn && (
          <DurationStepper
            value={setup.seconds}
            onChange={setup.setSeconds}
            label="tempo de cada vez"
          />
        )}
      </Card>

      {podium && (
        <Card>
          <SegmentedControl<QseFinish>
            label="O jogo termina quando"
            accessibilityLabel="O jogo termina quando"
            options={[
              {
                value: 'ultimo',
                label: 'Só faltar um',
                description: 'Todos adivinham, menos o último, que perde.',
              },
              {
                value: 'podio',
                label: '3 acertarem',
                description: 'Depois do terceiro acerto, a rodada vai até o fim.',
              },
            ]}
            value={finish}
            onChange={setup.setFinish}
          />
        </Card>
      )}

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
