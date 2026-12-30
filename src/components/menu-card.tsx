import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Children, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type PressableProps,
} from 'react-native';

import { OnlineIcon } from '@/components/online-mark';
import type { ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type MenuCardProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  icon: ButtonIconName;
  /** Linha curta embaixo do nome, lida junto com ele pelo leitor de tela. */
  detail?: string;
  /** `primary` é a carta azul e maior de quem começa uma partida; `plain`, a branca. */
  variant?: 'primary' | 'plain';
  /** Inclinação em graus, para um par de cartas parecer aberto na mão. */
  tilt?: number;
  /** Marca no canto de cima: também funciona online. A tela mostra a `OnlineLegend`. */
  online?: boolean;
};

/** Destino dos menus em forma de carta de baralho, com o ícone repetido nos cantos (T1). */
export function MenuCard({
  label,
  icon,
  detail,
  variant = 'plain',
  tilt = 0,
  online = false,
  ...rest
}: MenuCardProps) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const primary = variant === 'primary';
  const colors = primary
    ? { bg: theme.accent, edge: theme.accentEdge, fg: theme.onAccent }
    : { bg: theme.playingCard, edge: theme.playingCardEdge, fg: theme.onAccentSoft };
  const cornerSize = primary ? 22 : 16;
  const rotate = { rotate: `${tilt}deg` };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail && `${label}. ${detail}`}
      style={({ pressed }) => [
        styles.card,
        primary && styles.primary,
        { backgroundColor: colors.bg, borderBottomColor: colors.edge, transform: [rotate] },
        // A carta afunda como os botões em forma de ficha.
        pressed && {
          borderBottomColor: colors.bg,
          transform: [{ translateY: 2 }, rotate],
        },
      ]}
      {...rest}>
      <View style={styles.topCorner}>
        <CardIcon name={icon} size={cornerSize} color={colors.fg} />
      </View>
      <View style={styles.bottomCorner}>
        <CardIcon name={icon} size={cornerSize} color={colors.fg} />
      </View>
      {online && (
        <View style={styles.online}>
          <OnlineIcon size={18} color={colors.fg} />
        </View>
      )}
      <CardIcon name={icon} size={primary ? 60 : 40} color={colors.fg} />
      {/* As larguras quebram em "Partida / offline" e "Um celular / para todos". */}
      <ThemedText
        type="smallBold"
        style={[
          styles.label,
          primary && [styles.primaryLabel, { maxWidth: 110 * fontScale }],
          { color: colors.fg },
        ]}>
        {label}
      </ThemedText>
      {detail && (
        <ThemedText
          type="small"
          style={[styles.detail, { color: colors.fg, maxWidth: 98 * fontScale }]}>
          {detail}
        </ThemedText>
      )}
    </Pressable>
  );
}

/** Decorativo: o nome da carta é só o texto. */
function CardIcon({ name, size, color }: { name: ButtonIconName; size: number; color: string }) {
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={color}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Abaixo desta largura, ou com a letra do aparelho maior, três cartas não cabem numa linha. */
const THREE_COLUMNS_WIDTH = 360;
const LARGE_FONT_SCALE = 1.15;

/** Cartas lado a lado: duas, três ou quatro por linha, conforme a tela. */
export function MenuCardGrid({ children, maxColumns }: { children: ReactNode; maxColumns?: 2 }) {
  const { width, fontScale } = useWindowDimensions();
  const fitting =
    width < THREE_COLUMNS_WIDTH || fontScale > LARGE_FONT_SCALE ? 2 : width < 600 ? 3 : 4;
  const columns = Math.min(fitting, maxColumns ?? fitting);
  return (
    <View style={styles.grid}>
      {Children.map(children, (child) => (
        <View style={[styles.cell, { width: `${100 / columns}%` }]}>{child}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: 148,
    borderRadius: Radius.playingCard,
    borderBottomWidth: 5,
    paddingHorizontal: Spacing.two,
    // Deixa livres os cantos, onde ficam os ícones pequenos.
    paddingVertical: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  primary: {
    flex: 1,
    maxWidth: 200,
    minHeight: 226,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.five,
  },
  topCorner: {
    position: 'absolute',
    left: 10,
    top: 10,
  },
  bottomCorner: {
    position: 'absolute',
    right: 10,
    bottom: Spacing.two,
    transform: [{ rotate: '180deg' }],
  },
  online: {
    position: 'absolute',
    right: 10,
    top: 9,
  },
  label: {
    fontSize: 16,
    lineHeight: 20,
    textAlign: 'center',
  },
  primaryLabel: {
    fontSize: 22,
    lineHeight: 26,
  },
  detail: {
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    margin: -Spacing.one,
  },
  cell: {
    padding: Spacing.one,
  },
});
