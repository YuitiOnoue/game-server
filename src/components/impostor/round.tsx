import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { PlayerChips } from '@/components/player-chips';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { RoundTimer } from '@/components/impostor/round-timer';
import { GuessFromList, PossibleWords } from '@/components/impostor/word-list';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  aliveOf,
  canUndo,
  hasManyRounds,
  isImpostor,
  savedTimerMs,
  type ImpostorGame,
} from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import type { CountdownState } from '@/domain/timer';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

/** Valor de "Ninguém foi eliminado" na votação aberta. */
const NOBODY = -1;

type Stage =
  | { kind: 'tips' }
  | { kind: 'vote'; choice: PlayerId | null }
  | { kind: 'pickGuesser'; choice: PlayerId | null }
  | { kind: 'notImpostor'; playerId: PlayerId }
  | { kind: 'askGuess'; playerId: PlayerId };

type RoundProps = {
  game: ImpostorGame;
  nameOf: (id: PlayerId) => string;
  colors: PlayerColorMap;
  /** IMP-05.1: eliminado, ou `null` para ninguém. */
  onVote: (eliminatedId: PlayerId | null) => void;
  /** IMP-04.5: palpite de um impostor confirmado pelo app. */
  onGuess: (playerId: PlayerId, correct: boolean) => void;
  /** IMP-05.2: começa a votação fechada (passa e repassa). */
  onStartClosedVote: () => void;
  /** IMP-06.4: desfaz a última eliminação. */
  onUndo: () => void;
  /** IMP-08.1: guarda o tempo do timer. */
  onSaveTimer: (leftMs: number) => void;
  /** IMP-10.6: estado do timer para os aparelhos conectados. */
  onTimerChange: (state: CountdownState) => void;
  onEndGame: () => void;
};

/**
 * Rodada de dicas (IMP-04), votação aberta (IMP-05.1) e "Impostor vai adivinhar"
 * (IMP-04.5). Os passos intermediários ficam só na tela: ao reabrir, volta para
 * a rodada.
 */
export function Round(props: RoundProps) {
  const { game } = props;
  const [stage, setStage] = useState<Stage>({ kind: 'tips' });
  const bottomInset = useBottomInsetPadding();
  // O timer continua montado durante a votação, para "Voltar à rodada" não zerar o tempo.
  const tips = stage.kind === 'tips';
  return (
    <>
      <ScrollView contentContainerStyle={[styles.content, !tips && bottomInset]}>
        {tips && <RoundHeader game={game} nameOf={props.nameOf} colors={props.colors} />}
        {game.config.timer.enabled && (
          <View style={!tips && styles.hidden}>
            <RoundTimer
              key={game.round}
              seconds={game.config.timer.seconds}
              savedLeftMs={savedTimerMs(game)}
              onSave={props.onSaveTimer}
              onChange={props.onTimerChange}
            />
          </View>
        )}
        <RoundStage {...props} stage={stage} setStage={setStage} />
      </ScrollView>
      {tips && <RoundFooter {...props} setStage={setStage} />}
    </>
  );
}

/** IMP-04.1: número da rodada e quem começa. */
function RoundHeader({ game, nameOf, colors }: Pick<RoundProps, 'game' | 'nameOf' | 'colors'>) {
  const theme = useTheme();
  return (
    <>
      <ThemedText type="subtitle">
        {hasManyRounds(game.config.length) ? `Rodada ${game.round}` : 'Rodada de dicas'}
      </ThemedText>
      {game.starterId != null && (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText themeColor="textSecondary">Quem começa</ThemedText>
          <ThemedText type="subtitle" accessibilityLabel={`Quem começa: ${nameOf(game.starterId)}`}>
            <InlinePlayerName name={nameOf(game.starterId)} color={colors[game.starterId]} />
          </ThemedText>
        </View>
      )}
    </>
  );
}

function RoundStage({
  game,
  nameOf,
  colors,
  onVote,
  onGuess,
  onEndGame,
  onStartClosedVote,
  onUndo,
  stage,
  setStage,
}: RoundProps & { stage: Stage; setStage: (stage: Stage) => void }) {
  const theme = useTheme();
  const alive = aliveOf(game);
  const aliveOptions = alive.map((id) => ({
    value: id,
    label: nameOf(id),
    markerColor: colors[id] ?? theme.textSecondary,
  }));
  const card = (children: ReactNode) => (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>{children}</View>
  );
  const back = (
    <PrimaryButton
      icon="arrow-left"
      label="Voltar à rodada"
      variant="secondary"
      onPress={() => setStage({ kind: 'tips' })}
    />
  );

  if (stage.kind === 'vote') {
    return (
      <>
        <ThemedText type="subtitle">Votação</ThemedText>
        <ThemedText themeColor="textSecondary">
          O grupo vota em voz alta. Marque quem a maioria escolheu.
        </ThemedText>
        <SegmentedControl
          options={[...aliveOptions, { value: NOBODY, label: 'Ninguém foi eliminado' }]}
          value={stage.choice ?? undefined}
          onChange={(choice) => setStage({ kind: 'vote', choice })}
          accessibilityLabel="Quem foi eliminado"
          wrap
        />
        <PrimaryButton
          icon={ACTION_ICONS.confirmar}
          label="Confirmar votação"
          disabled={stage.choice == null}
          onPress={() => onVote(stage.choice === NOBODY ? null : stage.choice)}
        />
        {back}
      </>
    );
  }

  if (stage.kind === 'pickGuesser') {
    return (
      <>
        <ThemedText type="subtitle">Impostor vai adivinhar</ThemedText>
        <ThemedText themeColor="textSecondary">
          Quem se revelou como impostor? O app confere antes do palpite.
        </ThemedText>
        <SegmentedControl
          options={aliveOptions}
          value={stage.choice ?? undefined}
          onChange={(choice) => setStage({ kind: 'pickGuesser', choice })}
          accessibilityLabel="Quem vai adivinhar"
          wrap
        />
        <PrimaryButton
          icon="eye-outline"
          label="Conferir"
          disabled={stage.choice == null}
          onPress={() => {
            if (stage.choice == null) return;
            setStage(
              isImpostor(game, stage.choice)
                ? { kind: 'askGuess', playerId: stage.choice }
                : { kind: 'notImpostor', playerId: stage.choice },
            );
          }}
        />
        {back}
      </>
    );
  }

  if (stage.kind === 'notImpostor') {
    return (
      <>
        <ThemedText type="subtitle">
          <InlinePlayerName name={nameOf(stage.playerId)} color={colors[stage.playerId]} /> não é
          impostor
        </ThemedText>
        <ThemedText themeColor="textSecondary">Nada muda. A rodada continua.</ThemedText>
        {back}
      </>
    );
  }

  if (stage.kind === 'askGuess') {
    return (
      <>
        <ThemedText type="subtitle">
          <InlinePlayerName name={nameOf(stage.playerId)} color={colors[stage.playerId]} /> é
          impostor
        </ThemedText>
        {game.wordList ? (
          <>
            {/* IMP-01.12: o palpite é escolhido na lista e o app confere. */}
            <ThemedText themeColor="textSecondary">Qual é a palavra? Escolha na lista.</ThemedText>
            <GuessFromList game={game} onAnswer={(correct) => onGuess(stage.playerId, correct)} />
          </>
        ) : (
          <>
            <ThemedText themeColor="textSecondary">
              Peça o palpite em voz alta. O impostor acertou a palavra?
            </ThemedText>
            <PrimaryButton
              icon="check-circle-outline"
              label="Acertou"
              onPress={() => onGuess(stage.playerId, true)}
            />
            <PrimaryButton
              icon="close-circle-outline"
              label="Errou"
              variant="secondary"
              onPress={() => onGuess(stage.playerId, false)}
            />
          </>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          Se errar,{' '}
          <InlinePlayerName name={nameOf(stage.playerId)} color={colors[stage.playerId]} /> sai do
          jogo.
        </ThemedText>
      </>
    );
  }

  return (
    <>
      <PossibleWords list={game.wordList} />
      {game.config.impostorCanGuess && (
        <PrimaryButton
          icon="head-question-outline"
          label="Impostor vai adivinhar"
          variant="secondary"
          onPress={() => setStage({ kind: 'pickGuesser', choice: null })}
        />
      )}
      {hasManyRounds(game.config.length) &&
        card(
          <>
            <ThemedText type="smallBold">No jogo ({alive.length})</ThemedText>
            <PlayerChips names={alive.map(nameOf)} colors={alive.map((id) => colors[id])} />
          </>,
        )}
    </>
  );
}

/** Rodapé da rodada de dicas (T4): Desfazer + Encerrar e, embaixo, Fechar rodada. */
function RoundFooter({
  game,
  onEndGame,
  onStartClosedVote,
  onUndo,
  setStage,
}: RoundProps & { setStage: (stage: Stage) => void }) {
  return (
    <ScreenFooter>
      <View style={styles.footerRow}>
        {canUndo(game) && (
          <PrimaryButton
            icon={ACTION_ICONS.desfazer}
            label="Desfazer eliminação"
            variant="secondary"
            size="medium"
            style={styles.grow}
            onPress={onUndo}
          />
        )}
        <PrimaryButton
          icon={ACTION_ICONS.encerrar}
          label="Encerrar partida"
          variant="danger"
          size="medium"
          style={styles.grow}
          onPress={onEndGame}
        />
      </View>
      <PrimaryButton
        icon="check-circle-outline"
        label="Fechar rodada"
        variant={game.config.timer.enabled ? 'secondary' : 'primary'}
        onPress={() =>
          game.config.voting === 'closed'
            ? onStartClosedVote()
            : setStage({ kind: 'vote', choice: null })
        }
      />
    </ScreenFooter>
  );
}

const styles = StyleSheet.create({
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
    alignItems: 'center',
  },
});
