import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FieldLabel } from '@/components/field-label';
import { Notice } from '@/components/notice';
import { InlinePlayerNames } from '@/components/player-color-mark';
import { initialOf, PlayerPawn } from '@/components/player-pawns';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { Top5Clock } from '@/components/online/top5-turn';
import type {
  MostLikelyAction,
  MostLikelyReply,
  TelaMostLikely,
} from '@/domain/online/quem-e-mais-provavel';
import {
  cleanMostLikelyQuestion,
  mostLikelyCompletion,
  MAX_MOST_LIKELY_QUESTION_LENGTH,
  type MostLikelyPlayer,
  type MostLikelyResult,
} from '@/domain/quem-e-mais-provavel';
import { usePlayerPalette } from '@/hooks/use-player-colors';

export function MostLikelyRound({
  view,
  choice,
  onChoice,
}: {
  view: TelaMostLikely;
  choice?: number;
  onChoice: (id: number) => void;
}) {
  const color = usePlayerPalette();
  const [result] = view.results;
  return (
    <>
      {view.phase === 'voting' && (
        <>
          <ThemedText type="subtitle" accessibilityRole="header">
            {view.question}
          </ThemedText>
          {view.remainingMs !== null && (
            <Top5Clock
              key={`${view.round}:${view.remainingMs}`}
              remainingMs={view.remainingMs}
              expiredText="Tempo esgotado. O host pode esperar ou pular a pergunta."
            />
          )}
          <Notice
            text={`${view.confirmed ? 'Voto confirmado. ' : ''}${view.confirmedCount} de ${view.players.length} já votaram.`}
          />
          {!view.confirmed && (
            <SegmentedControl
              label="Em quem você vota?"
              accessibilityLabel="Em quem você vota?"
              wrap
              value={choice}
              onChange={onChoice}
              options={view.players.map((p) => ({
                value: p.id,
                label: p.name,
                markerColor: p.cor === undefined ? undefined : color(p.cor),
              }))}
            />
          )}
        </>
      )}
      {view.phase === 'result' && result && (
        <>
          <MostLikelyResultCard players={view.players} result={result} />
          {view.scores && (
            <MostLikelyScores players={view.players} scores={view.scores} title="Placar parcial" />
          )}
        </>
      )}
    </>
  );
}

export function MostLikelyResultCard({
  players,
  result,
}: {
  players: MostLikelyPlayer[];
  result: MostLikelyResult;
}) {
  const color = usePlayerPalette();
  const marked = (ids: number[]) =>
    players
      .filter((p) => ids.includes(p.id))
      .map((p) => ({ name: p.name, color: p.cor === undefined ? undefined : color(p.cor) }));
  return (
    <Card testID="most-likely-result">
      <ThemedText type="subtitle" accessibilityRole="header">
        {result.question}
      </ThemedText>
      <Notice
        tone="success"
        text={
          <>
            Mais votados: <InlinePlayerNames names={marked(result.leaders)} lastSeparator=" e " />
          </>
        }
      />
      {result.mode === 'open' && (
        <>
          <ThemedText>
            Totais:{' '}
            {result.totals
              .map((row) => `${players.find((p) => p.id === row.id)?.name}: ${row.votes}`)
              .join(' · ')}
          </ThemedText>
          <ThemedText>
            Pontuaram: <InlinePlayerNames names={marked(result.scorers)} lastSeparator=" e " />
          </ThemedText>
        </>
      )}
    </Card>
  );
}

export function MostLikelyScores({
  players,
  scores,
  title,
}: {
  players: MostLikelyPlayer[];
  scores: NonNullable<TelaMostLikely['scores']>;
  title: string;
}) {
  return (
    <Card>
      <ThemedText type="subtitle" accessibilityRole="header">
        {title}
      </ThemedText>
      {[...scores]
        .sort((a, b) => b.points - a.points)
        .map(({ id, points }) => {
          const player = players.find((p) => p.id === id);
          if (!player) return null;
          return (
            <View key={id} style={styles.score}>
              <PlayerPawn symbol={initialOf(player.name)} slot={player.cor} size={28} />
              <ThemedText style={styles.playerName}>{player.name}</ThemedText>
              <ThemedText type="smallBold">
                {points} {points === 1 ? 'ponto' : 'pontos'}
              </ThemedText>
            </View>
          );
        })}
    </Card>
  );
}

type QuestionAction = Extract<MostLikelyAction, { kind: 'write' | 'suggestions' }>;
type ReplyListener = (reply: MostLikelyReply) => void;
let lastRequestId = 0;

type QuestionProps = {
  connected: boolean;
  request: (action: QuestionAction) => MostLikelyReply | null | void;
  subscribe?: (listener: ReplyListener) => () => void;
};

function useQuestionWriter({ connected, request, subscribe }: QuestionProps) {
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const lastSuggestion = useRef(0);
  const lastWrite = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [handleReply] = useState(() => (reply: MostLikelyReply) => {
    if (reply.kind === 'suggestions' && reply.requestId === lastSuggestion.current)
      setSuggestions(reply.questions);
    if (reply.kind === 'written' && reply.requestId === lastWrite.current) {
      if (pending.current !== null) clearTimeout(pending.current);
      pending.current = null;
      setSending(false);
      setFeedback(
        reply.accepted
          ? 'Pergunta enviada.'
          : 'Pergunta repetida, inválida ou limite de cinco pendentes atingido.',
      );
      if (reply.accepted) setText('');
    }
  });
  useEffect(() => subscribe?.(handleReply), [subscribe, handleReply]);
  useEffect(
    () => () => {
      if (pending.current !== null) clearTimeout(pending.current);
    },
    [],
  );

  const suggest = () => {
    const requestId = ++lastRequestId;
    lastSuggestion.current = requestId;
    const reply = request({ kind: 'suggestions', requestId });
    if (reply) handleReply(reply);
  };
  const send = () => {
    const question = cleanMostLikelyQuestion(text);
    if (!connected || !question || sending) return;
    const requestId = ++lastRequestId;
    lastWrite.current = requestId;
    setSending(true);
    setFeedback('');
    pending.current = setTimeout(() => {
      pending.current = null;
      setSending(false);
      setFeedback('O host ainda não confirmou a pergunta. Confira a conexão e tente novamente.');
    }, 3000);
    const reply = request({ kind: 'write', requestId, text: question });
    if (reply) handleReply(reply);
  };
  const change = (value: string) => {
    setText(value);
    setFeedback('');
  };
  const canSend = connected && !sending && !!cleanMostLikelyQuestion(text);
  return { connected, text, change, feedback, suggestions, sending, canSend, suggest, send };
}

type QuestionWriter = ReturnType<typeof useQuestionWriter>;

function QuestionField({ writer }: { writer: QuestionWriter }) {
  return (
    <>
      <ThemedText>Quem é mais provável de…</ThemedText>
      <TextField
        accessibilityLabel="Pergunta"
        value={writer.text}
        onChangeText={writer.change}
        maxLength={MAX_MOST_LIKELY_QUESTION_LENGTH}
        placeholder="Ex.: perder o voo"
        editable={!writer.sending}
      />
      {!writer.connected && <Notice text="Aguarde a conexão com o host para enviar." />}
    </>
  );
}

function QuestionSuggestions({ writer }: { writer: QuestionWriter }) {
  return (
    <>
      <View testID="most-likely-suggestions" style={styles.suggestions}>
        {writer.suggestions.map(mostLikelyCompletion).map((completion) => (
          <PrimaryButton
            key={completion}
            label={completion}
            icon="text-box-outline"
            size="medium"
            variant="secondary"
            disabled={writer.sending}
            onPress={() => writer.change(completion)}
          />
        ))}
      </View>
      <PrimaryButton
        label="Sortear outras sugestões"
        size="medium"
        variant="secondary"
        disabled={!writer.connected}
        onPress={writer.suggest}
        icon="shuffle-variant"
      />
    </>
  );
}

/** QMP-02: fase em que cada pessoa escreve a sua pergunta, com as sugestões abaixo do campo. */
export function MostLikelyWriting({ view, ...props }: QuestionProps & { view: TelaMostLikely }) {
  const writer = useQuestionWriter(props);
  const { connected, suggest } = writer;
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !connected || view.confirmed) return;
    asked.current = true;
    suggest();
  }, [connected, suggest, view.confirmed]);
  return (
    <>
      <ThemedText type="subtitle" accessibilityRole="header">
        {view.confirmed ? 'Aguarde as outras perguntas' : 'Escreva uma pergunta para o grupo'}
      </ThemedText>
      <Notice
        text={`${view.confirmed ? 'Pergunta enviada. ' : ''}${view.confirmedCount} de ${view.players.length} já escreveram.`}
      />
      {!view.confirmed && (
        <>
          <QuestionField writer={writer} />
          {!!writer.feedback && <Notice text={writer.feedback} />}
          <PrimaryButton
            label="Enviar pergunta"
            icon={ACTION_ICONS.confirmar}
            disabled={!writer.canSend}
            onPress={writer.send}
          />
          <FieldLabel>Sugestões</FieldLabel>
          <QuestionSuggestions writer={writer} />
        </>
      )}
    </>
  );
}

/** QMP-02: escrever e votar são ações independentes. A confirmação mantém aberto o diálogo. */
export function MostLikelyQuestionDialog(props: QuestionProps) {
  const [open, setOpen] = useState(false);
  const writer = useQuestionWriter(props);
  return (
    <>
      <PrimaryButton
        label="Escrever pergunta"
        icon="pencil-outline"
        variant="secondary"
        onPress={() => {
          setOpen(true);
          if (writer.connected) writer.suggest();
        }}
      />
      <ConfirmDialog
        visible={open}
        title="Escrever pergunta"
        confirmLabel="Enviar pergunta"
        cancelLabel="Fechar"
        confirmDisabled={!writer.canSend}
        onConfirm={writer.send}
        onCancel={() => setOpen(false)}>
        <QuestionField writer={writer} />
        <QuestionSuggestions writer={writer} />
        {/* Junto do botão de enviar: com as sugestões, o campo fica fora da tela. */}
        {!!writer.feedback && <Notice text={writer.feedback} />}
      </ConfirmDialog>
    </>
  );
}

const styles = StyleSheet.create({
  score: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  playerName: { flex: 1 },
  suggestions: { gap: Spacing.three },
});
