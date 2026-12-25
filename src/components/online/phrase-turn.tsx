import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Notice } from '@/components/notice';
import { NomeConvidado } from '@/components/online/nome-convidado';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { cleanPhrase, MAX_PHRASE_LENGTH, type PhrasePlayerAction } from '@/domain/adivinhe-a-frase';
import type { PhraseView } from '@/domain/online/adivinhe-a-frase';
import { formatSeconds } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';

export function PhraseTurn({
  view,
  send,
  startedAt,
}: {
  view: PhraseView;
  send: (action: PhrasePlayerAction) => void;
  startedAt?: number;
}) {
  const { phase } = view;
  return (
    <View style={styles.center}>
      <ThemedText type="smallBold">Rodada {view.round}</ThemedText>
      {phase.kind === 'round-end' ? (
        <>
          <ThemedText type="title">Fim da rodada</ThemedText>
          <ThemedText themeColor="textSecondary">
            O host decide como começa a próxima rodada.
          </ThemedText>
        </>
      ) : (
        <>
          {!(view.guessing && phase.kind === 'guessing') && (
            <ThemedText type="title">
              {view.guessing ? (
                `Sua vez, ${view.nome}!`
              ) : (
                <>
                  Vez de <NomeConvidado nome={view.turnName} slot={view.turnColor} />
                </>
              )}
            </ThemedText>
          )}
          <PhrasePhaseView
            key={`${view.gameId}:${view.turn}`}
            view={view}
            send={send}
            startedAt={startedAt}
          />
        </>
      )}
    </View>
  );
}

function PhrasePhaseView({
  view,
  send,
  startedAt,
}: {
  view: PhraseView;
  send: (action: PhrasePlayerAction) => void;
  startedAt?: number;
}) {
  const { phase } = view;
  if (view.guessing && (phase.kind === 'writing' || phase.kind === 'voted')) {
    return <ThemedText>O grupo está escolhendo a sua frase</ThemedText>;
  }
  switch (phase.kind) {
    case 'writing':
      return <WritePhrase name={view.turnName} slot={view.turnColor} send={send} />;
    case 'wrote':
      return <ThemedText>Frase enviada. Aguarde o grupo terminar de escrever.</ThemedText>;
    case 'voted':
      return <ThemedText>Voto enviado. Aguarde o grupo terminar de votar.</ThemedText>;
    case 'voting':
      return (
        <>
          <ThemedText type="subtitle">Vote na melhor frase</ThemedText>
          {phase.options.map(({ option, text, own }) => (
            <PrimaryButton
              key={option}
              label={own ? `${text} (sua frase)` : text}
              variant="secondary"
              disabled={own}
              onPress={() => send({ kind: 'vote', option })}
            />
          ))}
        </>
      );
    case 'guessing':
      return (
        <>
          {view.guessing ? (
            <ThemedText type="subtitle">Sua vez, {view.nome}! Ouça as dicas</ThemedText>
          ) : (
            <ThemedText type="subtitle">{phase.phrase}</ThemedText>
          )}
          <PhraseClock key={phase.elapsedMs} elapsedMs={phase.elapsedMs} startedAt={startedAt} />
          {view.guessing ? (
            <PrimaryButton
              label="Desistir"
              icon={ACTION_ICONS.cancelar}
              variant="secondary"
              onPress={() => send({ kind: 'answer', guessed: false })}
            />
          ) : (
            <GuessedButton
              name={view.turnName}
              onConfirm={() => send({ kind: 'answer', guessed: true })}
            />
          )}
        </>
      );
    case 'reveal':
      return (
        <>
          <Notice
            tone={phase.guessed ? 'success' : 'info'}
            text={phase.guessed ? 'Acertou!' : 'Não acertou'}
          />
          <ThemedText type="subtitle">{phase.phrase}</ThemedText>
          <TimerReadout
            text={formatSeconds(Math.floor(phase.elapsedMs / 1000))}
            label="Tempo da vez"
          />
        </>
      );
  }
}

/** FRA-03.2: o acerto revela a frase para todos, então um toque sem querer precisa de confirmação. */
function GuessedButton({ name, onConfirm }: { name: string; onConfirm: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <PrimaryButton
        label="Acertou"
        icon={ACTION_ICONS.confirmar}
        onPress={() => setConfirming(true)}
      />
      <ConfirmDialog
        visible={confirming}
        title={`${name} acertou?`}
        message="O cronômetro para e a frase aparece para todos."
        confirmLabel="Sim, acertou"
        onConfirm={() => {
          setConfirming(false);
          onConfirm();
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

function WritePhrase({
  name,
  slot,
  send,
}: {
  name: string;
  slot?: number;
  send: (action: PhrasePlayerAction) => void;
}) {
  const [draft, setDraft] = useState('');
  const text = cleanPhrase(draft);
  const submit = () => {
    if (text) send({ kind: 'write', text });
  };
  return (
    <>
      <ThemedText>
        Escreva uma frase que tenha a cara de <NomeConvidado nome={name} slot={slot} />.
      </ThemedText>
      <TextField
        value={draft}
        onChangeText={setDraft}
        maxLength={MAX_PHRASE_LENGTH}
        accessibilityLabel="Sua frase"
        placeholder="Sua frase"
        onSubmitEditing={submit}
      />
      <PrimaryButton
        label="Enviar frase"
        icon={ACTION_ICONS.confirmar}
        disabled={!text}
        onPress={submit}
      />
    </>
  );
}

function PhraseClock({ elapsedMs, startedAt }: { elapsedMs: number; startedAt?: number }) {
  const [start] = useState(() => startedAt ?? Date.now() - elapsedMs);
  const [seconds, setSeconds] = useState(() => Math.floor(Math.max(0, Date.now() - start) / 1000));
  useTicker(true, () => setSeconds(Math.floor(Math.max(0, Date.now() - start) / 1000)));
  return <TimerReadout text={formatSeconds(seconds)} label="Tempo decorrido" />;
}

const styles = StyleSheet.create({
  center: { alignSelf: 'stretch', gap: Spacing.three },
});
