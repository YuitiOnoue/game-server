import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Platform, View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import type { ButtonIconName } from '@/components/primary-button';
import { Spacing } from '@/constants/theme';

/** Na web, o cabeçalho encosta os ícones na borda da tela. No Android e no iOS ele já dá a margem. */
export const HEADER_EDGE_SPACE = Platform.OS === 'web' ? Spacing.three : 0;

/**
 * Atalho só com ícone no canto superior direito do cabeçalho (RNF-06), como o
 * histórico de jogadas dos Dados e da Roleta e as rodadas da Fodinha. O nome
 * acessível descreve a ação, já que o ícone não tem texto. `danger` é só para o
 * "Encerrar" dos jogos (`GameHeader`). `edge` é o lado do cabeçalho em que ele fica sozinho.
 */
export function HeaderIconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone,
  disabled,
  edge,
}: {
  icon: ButtonIconName;
  accessibilityLabel: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  edge?: 'left' | 'right';
}) {
  const button = (
    <IconButton
      icon={(color) => <MaterialCommunityIcons name={icon} size={26} color={color} aria-hidden />}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      tone={tone}
      disabled={disabled}
    />
  );
  if (!edge) return button;
  const space = { [edge === 'left' ? 'marginLeft' : 'marginRight']: HEADER_EDGE_SPACE };
  return <View style={space}>{button}</View>;
}
