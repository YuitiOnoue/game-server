import { StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { FieldLabel } from '@/components/field-label';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { MAX_SECRET_ORDER_THEME_LENGTH, SECRET_ORDER_THEMES } from '@/domain/ordem-secreta';

/** ORD-01.2: tema escrito pelo grupo ou escolhido entre os exemplos. */
export function SecretOrderTheme({
  value,
  onChange,
  allowSwap,
  onAllowSwapChange,
  shuffleOrder,
  onShuffleOrderChange,
}: {
  value: string;
  onChange: (theme: string) => void;
  allowSwap: boolean;
  onAllowSwapChange: (checked: boolean) => void;
  shuffleOrder: boolean;
  onShuffleOrderChange?: (checked: boolean) => void;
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
      <CheckboxRow
        label="Permitir trocar dois nomes"
        checked={allowSwap}
        onChange={onAllowSwapChange}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Depois da primeira revelação, o grupo pode trocar dois nomes ainda ocultos, uma vez.
      </ThemedText>
      {onShuffleOrderChange && (
        <>
          <CheckboxRow
            label="Ordem inicial aleatória"
            checked={shuffleOrder}
            onChange={onShuffleOrderChange}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Embaralha os nomes no início. Você ainda pode ajustar a ordem antes de confirmar.
          </ThemedText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: Spacing.two } });
