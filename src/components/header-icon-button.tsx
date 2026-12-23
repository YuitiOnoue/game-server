import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { IconButton } from '@/components/icon-button';
import type { ButtonIconName } from '@/components/primary-button';

/**
 * Atalho só com ícone no canto superior direito do cabeçalho (RNF-06), como o
 * histórico de jogadas dos Dados e da Roleta e as rodadas da Fodinha. O nome
 * acessível descreve a ação, já que o ícone não tem texto. `danger` é só para o
 * "Encerrar" dos jogos (`GameHeader`).
 */
export function HeaderIconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone,
  disabled,
}: {
  icon: ButtonIconName;
  accessibilityLabel: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}) {
  return (
    <IconButton
      icon={(color) => <MaterialCommunityIcons name={icon} size={26} color={color} aria-hidden />}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      tone={tone}
      disabled={disabled}
    />
  );
}
