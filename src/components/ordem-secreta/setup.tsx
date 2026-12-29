import { StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { MAX_SECRET_ORDER_THEME_LENGTH, SECRET_ORDER_THEMES } from '@/domain/ordem-secreta';

export const SECRET_ORDER_RULES =
  'Cada jogador recebe um número secreto e dá uma dica em voz alta. O grupo tenta pôr os nomes em ordem do menor número para o maior.';

/** ORD-01.2: tema escrito pelo grupo ou escolhido entre os exemplos. */
export function SecretOrderTheme({
  value,
  onChange,
}: {
  value: string;
  onChange: (theme: string) => void;
}) {
  return (
    <View style={styles.fields}>
      <FieldLabel>Tema</FieldLabel>
      <TextField
        accessibilityLabel="Tema"
        placeholder="Ex.: Lugares, do mais frio ao mais quente"
        value={value}
        onChangeText={onChange}
        maxLength={MAX_SECRET_ORDER_THEME_LENGTH}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Escolha o que comparar e em que escala.
      </ThemedText>
      <FieldLabel>Sugestões de tema</FieldLabel>
      {SECRET_ORDER_THEMES.map((theme) => (
        <PrimaryButton
          key={theme}
          label={theme}
          variant="secondary"
          size="medium"
          onPress={() => onChange(theme)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: Spacing.two } });
