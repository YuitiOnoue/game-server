import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { SecretEntry } from '@/components/secret-entry';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { MAX_WORD_LENGTH } from '@/domain/dictionary';
import { prepareForbiddenWords, prepareGroupWords, type GroupWord } from '@/domain/group-words';
import type { PlayerColorMap } from '@/hooks/use-player-colors';

type Participant = { id: number; name: string };
/** Palavra com quem a escreveu. */
export type AuthoredWord = GroupWord & { playerId: number };

const NO_WORDS: readonly string[] = [];

const ERRORS = {
  repeated: 'Escolha palavras diferentes das que já foram escritas.',
  forbidden: 'Cada palavra precisa de pelo menos uma proibida, diferente dela.',
};

/**
 * Rodada de palavras do grupo (RF-08.8, PRO-01.7): o celular passa por todos, e cada um escreve
 * as suas em segredo. Só entrega as palavras quando o último guarda.
 */
export function GroupWordCollection({
  participants,
  colors,
  perPlayer,
  withForbidden = false,
  previous = NO_WORDS,
  onDone,
  onCancel,
}: {
  participants: readonly Participant[];
  colors: PlayerColorMap;
  perPlayer: number;
  /** Cada palavra leva também as suas proibidas. */
  withForbidden?: boolean;
  /** Palavras de rodadas anteriores, que não podem voltar. */
  previous?: readonly string[];
  onDone: (words: AuthoredWord[]) => void;
  onCancel: () => void;
}) {
  const [words, setWords] = useState<AuthoredWord[]>([]);
  // Quem entra ou sai da sessão no meio não muda a roda desta rodada.
  const [writers] = useState(participants);
  const writer = writers[Math.min(writers.length - 1, Math.floor(words.length / perPlayer))];
  return (
    <GroupWordEntry
      key={writer.id}
      name={writer.name}
      color={colors[writer.id]}
      count={perPlayer}
      withForbidden={withForbidden}
      previous={[...previous, ...words.map((word) => word.text)]}
      onSave={(written) => {
        const all = [...words, ...written.map((word) => ({ ...word, playerId: writer.id }))];
        if (all.length === writers.length * perPlayer) onDone(all);
        else setWords(all);
      }}
      onCancel={onCancel}
    />
  );
}

/** Só o participante atual vê os campos que está preenchendo. */
function GroupWordEntry({
  name,
  color,
  count,
  withForbidden,
  previous,
  onSave,
  onCancel,
}: {
  name: string;
  color?: string;
  count: number;
  withForbidden: boolean;
  previous: readonly string[];
  onSave: (words: GroupWord[]) => void;
  onCancel: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState(() =>
    Array.from({ length: count }, () => ({ text: '', forbidden: '' })),
  );
  const [error, setError] = useState<keyof typeof ERRORS>();

  const save = () => {
    if (withForbidden) {
      const result = prepareForbiddenWords(previous, input, count);
      if (result.ok) onSave(result.words);
      else setError(result.error);
      return;
    }
    const words = prepareGroupWords(
      previous,
      input.map((word) => word.text),
      count,
    );
    if (words) onSave(words.map((text) => ({ text, forbidden: [] })));
    else setError('repeated');
  };
  const change = (index: number, patch: Partial<(typeof input)[number]>) => {
    setInput((current) => current.map((word, i) => (i === index ? { ...word, ...patch } : word)));
    setError(undefined);
  };
  const cancel = (
    <PrimaryButton
      label="Cancelar rodada de palavras"
      icon={ACTION_ICONS.cancelar}
      variant="secondary"
      onPress={onCancel}
    />
  );
  const what = count === 1 ? 'uma palavra' : `${count} palavras`;

  return (
    <SecretEntry
      open={open}
      onOpenChange={setOpen}
      pass={{
        name,
        color,
        note: withForbidden
          ? `Escreva ${what} e as proibidas em segredo.`
          : `Escreva ${what} em segredo.`,
      }}
      passFooter={cancel}
      footer={
        <>
          <PrimaryButton
            label={count === 1 ? 'Guardar palavra' : 'Guardar palavras'}
            icon={ACTION_ICONS.confirmar}
            disabled={input.some(
              (word) => !word.text.trim() || (withForbidden && !word.forbidden.trim()),
            )}
            onPress={save}
          />
          {cancel}
        </>
      }>
      <ThemedText type="subtitle">{name}, escreva em segredo</ThemedText>
      {withForbidden && (
        <ThemedText type="small" themeColor="textSecondary">
          Outro time vai descrever as suas palavras sem falar as proibidas. Separe as proibidas por
          vírgula.
        </ThemedText>
      )}
      {input.map((word, index) => (
        <View key={index} style={styles.word}>
          <TextField
            accessibilityLabel={`Palavra ${index + 1}`}
            placeholder={withForbidden ? `Palavra ${index + 1}` : undefined}
            value={word.text}
            maxLength={MAX_WORD_LENGTH}
            autoCorrect={false}
            autoComplete="off"
            onChangeText={(text) => change(index, { text })}
          />
          {withForbidden && (
            <TextField
              accessibilityLabel={`Proibidas da palavra ${index + 1}`}
              placeholder="Proibidas, ex.: praia, areia"
              value={word.forbidden}
              autoCorrect={false}
              autoComplete="off"
              onChangeText={(forbidden) => change(index, { forbidden })}
            />
          )}
        </View>
      ))}
      {error && <Notice text={ERRORS[error]} />}
    </SecretEntry>
  );
}

const styles = StyleSheet.create({
  word: {
    gap: Spacing.two,
  },
});
