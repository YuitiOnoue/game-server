import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { Notice } from '@/components/notice';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { MAX_WORD_LENGTH } from '@/domain/dictionary';
import { prepareGroupWords } from '@/domain/group-words';
import { useHideSecret } from '@/hooks/use-hide-secret';

/** RF-08.8: só o participante atual vê os campos que está preenchendo. */
export function GroupWordEntry({
  name,
  color,
  count,
  previous,
  onSave,
  onCancel,
}: {
  name: string;
  color?: string;
  count: number;
  previous: readonly string[];
  onSave: (words: string[]) => void;
  onCancel: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState(() => Array.from({ length: count }, () => ''));
  const [invalid, setInvalid] = useState(false);
  useHideSecret(() => setOpen(false));

  const save = () => {
    const words = prepareGroupWords(previous, input, count);
    if (!words) setInvalid(true);
    else onSave(words);
  };
  const cancel = (
    <PrimaryButton
      label="Cancelar rodada de palavras"
      icon={ACTION_ICONS.cancelar}
      variant="secondary"
      onPress={onCancel}
    />
  );

  if (!open) {
    return (
      <>
        <ScrollView contentContainerStyle={styles.content}>
          <PassPhone
            name={name}
            color={color}
            note={
              count === 1
                ? 'Escreva uma palavra em segredo.'
                : `Escreva ${count} palavras em segredo.`
            }
            onReveal={() => setOpen(true)}
          />
        </ScrollView>
        <ScreenFooter>{cancel}</ScreenFooter>
      </>
    );
  }

  return (
    <KeyboardAvoidingScreen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ThemedText type="subtitle">{name}, escreva em segredo</ThemedText>
        {input.map((value, index) => (
          <TextField
            key={index}
            accessibilityLabel={`Palavra ${index + 1}`}
            value={value}
            maxLength={MAX_WORD_LENGTH}
            autoCorrect={false}
            autoComplete="off"
            onChangeText={(text) => {
              setInput((current) => current.map((word, i) => (i === index ? text : word)));
              setInvalid(false);
            }}
          />
        ))}
        {invalid && <Notice text="Escolha palavras diferentes das que já foram escritas." />}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label={count === 1 ? 'Guardar palavra' : 'Guardar palavras'}
          icon={ACTION_ICONS.confirmar}
          disabled={input.some((word) => !word.trim())}
          onPress={save}
        />
        {cancel}
      </ScreenFooter>
    </KeyboardAvoidingScreen>
  );
}

const styles = StyleSheet.create({
  content: { ...ScreenContent, gap: Spacing.three },
});
