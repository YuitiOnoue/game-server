import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { OnlineIcon } from '@/components/online-mark';
import { ThemedText } from '@/components/themed-text';
import { PlayerColorMark } from '@/components/player-color-mark';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Nome de um ícone do conjunto Material Community Icons. */
export type ButtonIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const ONLINE_ICON_SIZE = 24;

type PrimaryButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  markerColor?: string;
  /**
   * Todo botão tem cor, para não se confundir com texto ou aviso (RNF-06):
   * `primary` azul cheio, `secondary` azul claro, `danger` vermelho claro para
   * ações que encerram ou apagam algo, `dangerSolid` vermelho cheio para confirmar uma delas, `warning` âmbar claro para ações que zeram
   * algo que dá para refazer ou passam a vez sem ponto (RNF-11).
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'dangerSolid' | 'warning';
  /** Linha curta embaixo do texto, lida junto com ele pelo leitor de tela. */
  detail?: string;
  /** `medium` para botões ao lado de campos de texto. */
  size?: 'large' | 'medium';
  /**
   * Ícone desenhado à esquerda do texto (RNF-06): botões da tela inicial, do
   * menu da sessão e da partida têm ícone; o texto continua sempre visível.
   */
  icon?: ButtonIconName;
  /** `top` põe o ícone em cima do texto, para botões estreitos lado a lado. */
  iconPosition?: 'left' | 'top';
  /** Marca no canto direito: também funciona online. A tela mostra a `OnlineLegend`. */
  online?: boolean;
};

/** Botão grande, pensado para uso em mesa (RNF-06). */
export function PrimaryButton({
  label,
  detail,
  markerColor,
  variant = 'primary',
  size = 'large',
  icon,
  iconPosition = 'left',
  online = false,
  disabled,
  style,
  ...rest
}: PrimaryButtonProps) {
  const theme = useTheme();
  const colors = {
    primary: { bg: theme.accent, edge: theme.accentEdge, fg: theme.onAccent },
    secondary: { bg: theme.accentSoft, edge: theme.accentSoftEdge, fg: theme.onAccentSoft },
    danger: { bg: theme.dangerSoft, edge: theme.dangerSoftEdge, fg: theme.onDangerSoft },
    dangerSolid: { bg: theme.dangerFill, edge: theme.dangerEdge, fg: theme.onAccent },
    warning: { bg: theme.warningSoft, edge: theme.warningSoftEdge, fg: theme.onWarningSoft },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail && `${label}. ${detail}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        size === 'medium' && styles.buttonMedium,
        size === 'medium' && icon && styles.buttonMediumWithIcon,
        icon && iconPosition === 'top' && styles.buttonIconTop,
        online && styles.buttonOnline,
        { backgroundColor: colors.bg, borderBottomColor: colors.edge },
        // A ficha afunda: a borda some e o botão desce, sem mexer no que está em volta.
        state.pressed && [styles.pressed, { borderBottomColor: colors.bg }],
        disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      <View
        style={[
          styles.row,
          size === 'medium' && styles.rowMedium,
          iconPosition === 'top' && styles.column,
        ]}>
        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={size === 'medium' ? 22 : 30}
            color={colors.fg}
            // Decorativo: o nome do botão continua sendo só o texto.
            aria-hidden
            importantForAccessibility="no-hide-descendants"
          />
        )}
        {markerColor && (
          <PlayerColorMark dot={size === 'medium'} color={markerColor} outline={colors.fg} />
        )}
        <View style={styles.texts}>
          <ThemedText
            type="subtitle"
            style={[
              styles.label,
              size === 'medium' && styles.labelMedium,
              icon && styles.labelWithIcon,
              iconPosition === 'top' && styles.labelCenter,
              { color: colors.fg },
            ]}>
            {label}
          </ThemedText>
          {detail && (
            <ThemedText type="small" style={{ color: colors.fg }}>
              {detail}
            </ThemedText>
          )}
        </View>
      </View>
      {online && (
        <View style={styles.online}>
          <OnlineIcon size={ONLINE_ICON_SIZE} color={colors.fg} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 64,
    borderRadius: Radius.button,
    borderBottomWidth: 5,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonMedium: {
    minHeight: 54,
    borderBottomWidth: 4,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    flexShrink: 0,
  },
  row: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  rowMedium: {
    gap: Spacing.one + Spacing.half,
  },
  // Ícone e texto cabem numa linha nos atalhos lado a lado da partida.
  buttonMediumWithIcon: {
    paddingHorizontal: Spacing.two,
  },
  buttonIconTop: {
    borderRadius: Radius.tile,
    paddingVertical: Spacing.two,
  },
  column: {
    flexDirection: 'column',
    gap: Spacing.half,
  },
  texts: {
    flexShrink: 1,
  },
  // O texto quebra a linha antes de chegar ao ícone de online.
  buttonOnline: {
    paddingRight: Spacing.three + ONLINE_ICON_SIZE + Spacing.two,
  },
  online: {
    position: 'absolute',
    right: Spacing.three,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  labelCenter: {
    textAlign: 'center',
  },
  pressed: {
    transform: [{ translateY: 2 }],
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    fontSize: 22,
    lineHeight: 28,
  },
  labelWithIcon: {
    flexShrink: 1,
  },
  labelMedium: {
    fontSize: 18,
    lineHeight: 24,
  },
});
