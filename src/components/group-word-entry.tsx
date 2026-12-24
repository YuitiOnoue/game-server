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

export const GROUP_WORD_ERRORS = {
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

/** Rascunho das palavras de uma pessoa, conferido ao guardar. */
export function useGroupWordDraft({
  count,
  withForbidden = false,
  previous = NO_WORDS,
}: {
  count: number;
  /** Cada palavra leva também as suas proibidas (PRO-01.7). */
  withForbidden?: boolean;
  previous?: readonly string[];
}) {
  const [input, setInput] = useState(() =>
    Array.from({ length: count }, () => ({ text: '', forbidden: '' })),
  );
  const [error, setError] = useState<keyof typeof GROUP_WORD_ERRORS>();
  return {
    input,
    error,
    withForbidden,
    ready: input.every((word) => word.text.trim() && (!withForbidden || word.forbidden.trim())),
    change(index: number, patch: Partial<(typeof input)[number]>) {
      setInput((current) => current.map((word, i) => (i === index ? { ...word, ...patch } : word)));
      setError(undefined);
    },
    /** As palavras limpas, ou `null` com o erro na tela. */
    check(): GroupWord[] | null {
      if (withForbidden) {
        const result = prepareForbiddenWords(previous, input, count);
        if (result.ok) return result.words;
        setError(result.error);
        return null;
      }
      const words = prepareGroupWords(
        previous,
        input.map((word) => word.text),
        count,
      );
      if (!words) setError('repeated');
      return words && words.map((text) => ({ text, forbidden: [] }));
    },
  };
}

/** Campos do rascunho, iguais no celular do host e no aparelho do convidado. */
export function GroupWordFields({ draft }: { draft: ReturnType<typeof useGroupWordDraft> }) {
  const { input, error, withForbidden, change } = draft;
  return (
    <>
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
      {error && <Notice text={GROUP_WORD_ERRORS[error]} />}
    </>
  );
}

/** Só o participante atual vê os campos que está preenchendo. */
export function GroupWordEntry({
  name,
  color,
  own,
  fallback,
  count,
  withForbidden = false,
  previous,
  onOpenChange,
  onSave,
  onCancel,
}: {
  name: string;
  color?: string;
  /** Com a sala online: o próprio host, ou alguém cujo aparelho caiu. */
  own?: boolean;
  fallback?: boolean;
  count: number;
  withForbidden?: boolean;
  previous: readonly string[];
  onOpenChange?: (open: boolean) => void;
  onSave: (words: GroupWord[]) => void;
  onCancel: () => void;
}) {
  const [open, setOpen] = useState(false);
  const draft = useGroupWordDraft({ count, withForbidden, previous });
  const save = () => {
    const words = draft.check();
    if (words) onSave(words);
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
      onOpenChange={(value) => {
        setOpen(value);
        onOpenChange?.(value);
      }}
      pass={{
        own,
        fallback,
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
            disabled={!draft.ready}
            onPress={save}
          />
          {cancel}
        </>
      }>
      <ThemedText type="subtitle">{name}, escreva em segredo</ThemedText>
      <GroupWordFields draft={draft} />
    </SecretEntry>
  );
}

const styles = StyleSheet.create({
  word: {
    gap: Spacing.two,
  },
});
