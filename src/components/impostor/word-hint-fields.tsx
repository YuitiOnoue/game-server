import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MAX_HINT_LENGTH, MAX_WORD_LENGTH } from '@/domain/impostor';

/** Palavra e dica do Impostor (IMP-03.1, IMP-03.4), no celular do host ou no do convidado. */
export function WordHintFields({
  word,
  hint,
  hintRequired,
  autoFocus,
  onChangeWord,
  onChangeHint,
  onSubmit,
}: {
  word: string;
  hint: string;
  hintRequired: boolean;
  autoFocus?: boolean;
  onChangeWord: (word: string) => void;
  onChangeHint: (hint: string) => void;
  onSubmit: () => void;
}) {
  return (
    <>
      <TextField
        value={word}
        onChangeText={onChangeWord}
        maxLength={MAX_WORD_LENGTH}
        autoFocus={autoFocus}
        autoCorrect={false}
        accessibilityLabel="Palavra secreta"
        placeholder="Palavra secreta"
      />
      <ThemedText type="smallBold">
        {hintRequired ? 'Dica para o impostor' : 'Dica (opcional)'}
      </ThemedText>
      <TextField
        value={hint}
        onChangeText={onChangeHint}
        maxLength={MAX_HINT_LENGTH}
        autoCorrect={false}
        onSubmitEditing={onSubmit}
        accessibilityLabel="Dica"
        placeholder={hintRequired ? 'Uma pista sem entregar a palavra' : undefined}
      />
    </>
  );
}
