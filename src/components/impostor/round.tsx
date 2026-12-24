import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { GameHeader } from '@/components/game-header';
import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { PlayerChips } from '@/components/player-chips';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { RoundGuess } from '@/components/impostor/guess-question';
import { PhaseLayout } from '@/components/impostor/phase-layout';
import { RoleReview } from '@/components/impostor/role-review';
import { RoundTimer } from '@/components/impostor/round-timer';
import { PossibleWords } from '@/components/impostor/word-list';
import { UndoDialog } from '@/components/undo-dialog';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  aliveOf,
  canUndo,
  hasManyRounds,
  isImpostor,
  savedTimerMs,
  undoLabel,
  type ImpostorGame,
} from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import type { CountdownState } from '@/domain/timer';
import { useLatest } from '@/hooks/use-app-lifecycle';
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
  /** IMP-10.6: entrou na votação aberta ou saiu dela. */
  onOpenVoteChange: (open: boolean) => void;
  /** IMP-10.9: papel do host, quando ele pode rever; `null` esconde o botão. */
  ownRole: { word: string | null; hint: string | null } | null;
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
  const [confirmUndo, setConfirmUndo] = useState(false);
  // O timer continua montado durante a votação, para "Voltar à rodada" não zerar o tempo.
  const tips = stage.kind === 'tips';
  const openVote = stage.kind === 'vote';
  const onOpenVoteChange = useLatest(props.onOpenVoteChange);
  useEffect(() => {
    if (!openVote) return;
    const change = onOpenVoteChange.current;
    change(true);
    return () => change(false);
  }, [onOpenVoteChange, openVote]);
  return (
    <>
      <ScrollView style={!tips && styles.hidden} contentContainerStyle={styles.content}>
        {tips && <RoundHeader game={game} nameOf={props.nameOf} colors={props.colors} />}
        {game.config.timer.enabled && (
          <RoundTimer
            key={game.round}
            seconds={game.config.timer.seconds}
            savedLeftMs={savedTimerMs(game)}
            onSave={props.onSaveTimer}
            onChange={props.onTimerChange}
          />
        )}
        {tips && props.ownRole && <RoleReview {...props.ownRole} />}
        {tips && <RoundTips {...props} setStage={setStage} />}
      </ScrollView>
      {!tips && <RoundStage {...props} stage={stage} setStage={setStage} />}
      {/* Na votação e no palpite, a volta é o "Voltar à rodada": o Desfazer fica apagado. */}
      <GameHeader
        undo={{
          label: undoLabel(game),
          disabled: !tips || !canUndo(game),
          onPress: () => setConfirmUndo(true),
        }}
        endLabel="Encerrar partida"
        onEnd={props.onEndGame}
      />
      <UndoDialog
        visible={tips && confirmUndo}
        label={undoLabel(game)}
        onConfirm={() => {
          setConfirmUndo(false);
          props.onUndo();
        }}
        onCancel={() => setConfirmUndo(false)}
      />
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

/** Votação aberta e "Impostor vai adivinhar", com as ações no rodapé (T4). */
function RoundStage({
  game,
  nameOf,
  colors,
  onVote,
  onGuess,
  stage,
  setStage,
}: RoundProps & { stage: Stage; setStage: (stage: Stage) => void }) {
  const theme = useTheme();
  const aliveOptions = aliveOf(game).map((id) => ({
    value: id,
    label: nameOf(id),
    markerColor: colors[id] ?? theme.textSecondary,
  }));
  const back = (
    <PrimaryButton
      icon="arrow-left"
      label="Voltar à rodada"
      variant="secondary"
      size="medium"
      onPress={() => setStage({ kind: 'tips' })}
    />
  );

  if (stage.kind === 'vote') {
    return (
      <PhaseLayout
        footer={
          <>
            {back}
            <PrimaryButton
              icon={ACTION_ICONS.confirmar}
              label="Confirmar votação"
              disabled={stage.choice == null}
              onPress={() => onVote(stage.choice === NOBODY ? null : stage.choice)}
            />
          </>
        }>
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
      </PhaseLayout>
    );
  }

  if (stage.kind === 'pickGuesser') {
    return (
      <PhaseLayout
        footer={
          <>
            {back}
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
          </>
        }>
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
      </PhaseLayout>
    );
  }

  if (stage.kind === 'notImpostor') {
    return (
      <PhaseLayout footer={back}>
        <ThemedText type="subtitle">
          <InlinePlayerName name={nameOf(stage.playerId)} color={colors[stage.playerId]} /> não é
          impostor
        </ThemedText>
        <ThemedText themeColor="textSecondary">Nada muda. A rodada continua.</ThemedText>
      </PhaseLayout>
    );
  }

  if (stage.kind === 'askGuess') {
    return (
      <RoundGuess
        game={game}
        playerId={stage.playerId}
        nameOf={nameOf}
        colors={colors}
        remote={false}
        onAnswer={(correct) => onGuess(stage.playerId, correct)}
      />
    );
  }

  return null;
}

/** Corpo da rodada de dicas, abaixo do timer. */
function RoundTips({
  game,
  nameOf,
  colors,
  setStage,
}: RoundProps & { setStage: (stage: Stage) => void }) {
  const theme = useTheme();
  const alive = aliveOf(game);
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
      {hasManyRounds(game.config.length) && (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">No jogo ({alive.length})</ThemedText>
          <PlayerChips names={alive.map(nameOf)} colors={alive.map((id) => colors[id])} />
        </View>
      )}
    </>
  );
}

/** Rodapé da rodada de dicas (T4): Fechar rodada. */
function RoundFooter({
  game,
  onStartClosedVote,
  setStage,
}: RoundProps & { setStage: (stage: Stage) => void }) {
  return (
    <ScreenFooter>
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
