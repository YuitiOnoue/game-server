import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useId } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { OnlineIcon, OnlineLegend, onlineMarkProps } from '@/components/online-mark';
import type { ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { GameOption } from '@/domain/preset';
import { useTheme } from '@/hooks/use-theme';

const ONLINE_LEGEND = 'Também tem na Partida online';

type GamePickerProps = {
  options: readonly (GameOption & { icon: ButtonIconName })[];
  value: number | undefined;
  onChange: (value: number) => void;
};

/** Jogos em cartas pequenas, com ícone; a do jogo escolhido fica azul (RF-10.14). */
export function GamePicker({ options, value, onChange }: GamePickerProps) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const legendId = useId();
  const columns = fontScale > 1.15 ? 2 : width < 600 ? 3 : 4;
  return (
    <View style={styles.container}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Jogo" style={styles.grid}>
        {options.map(({ value: game, label, icon, disabledReason, online }) => {
          const selected = game === value;
          const color = selected
            ? theme.onAccent
            : disabledReason
              ? theme.textSecondary
              : theme.onAccentSoft;
          const bg = selected
            ? theme.accent
            : disabledReason
              ? theme.backgroundSelected
              : theme.playingCard;
          const edge = selected
            ? theme.accentEdge
            : disabledReason
              ? theme.backgroundSelected
              : theme.playingCardEdge;
          return (
            <View key={game} style={[styles.cell, { width: `${100 / columns}%` }]}>
              <Pressable
                accessibilityRole="radio"
                aria-checked={selected}
                accessibilityLabel={disabledReason ? `${label}. ${disabledReason}` : label}
                accessibilityState={{ checked: selected, disabled: !!disabledReason }}
                disabled={!!disabledReason}
                {...(online && onlineMarkProps(legendId, ONLINE_LEGEND))}
                onPress={() => onChange(game)}
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: bg, borderBottomColor: edge },
                  pressed && { borderBottomColor: bg, transform: [{ translateY: 2 }] },
                ]}>
                <MaterialCommunityIcons
                  name={icon}
                  size={28}
                  color={color}
                  aria-hidden
                  importantForAccessibility="no-hide-descendants"
                />
                <ThemedText type="smallBold" style={[styles.label, { color }]}>
                  {label}
                </ThemedText>
                {disabledReason && (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.reason}>
                    {/* Sem quebrar entre "Falta" e o número. */}
                    {disabledReason.replace(/ (\d+\.)$/, '\u00a0$1')}
                  </ThemedText>
                )}
                {online && (
                  <View style={styles.online}>
                    <OnlineIcon size={14} color={color} />
                  </View>
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
      {options.some((option) => option.online) && (
        <OnlineLegend id={legendId} text={ONLINE_LEGEND} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    margin: -Spacing.one,
  },
  cell: {
    padding: Spacing.one,
  },
  card: {
    flexGrow: 1,
    minHeight: 80,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.two,
    borderRadius: Radius.playingCard,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  label: {
    fontSize: 15,
    lineHeight: 18,
    textAlign: 'center',
  },
  reason: {
    fontSize: 13,
    lineHeight: 16,
    textAlign: 'center',
  },
  online: {
    position: 'absolute',
    right: 9,
    top: 8,
  },
});
