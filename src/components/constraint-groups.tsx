import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { InlinePlayerNames, PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Radius, Spacing } from '@/constants/theme';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

type Player = { id: number; name: string };

type ConstraintGroupsProps = {
  title: string;
  description: string;
  players: readonly Player[];
  colors: PlayerColorMap;
  groups: readonly number[][];
  onChange: (groups: number[][]) => void;
};

/** Editor de grupos "sempre juntos" / "sempre separados" (RF-02.5). */
export function ConstraintGroups({
  title,
  description,
  players,
  colors,
  groups,
  onChange,
}: ConstraintGroupsProps) {
  const theme = useTheme();
  const [selected, setSelected] = useState<number[]>([]);
  const nameOf = (id: number) => players.find((p) => p.id === id)?.name ?? '?';

  const toggle = (id: number) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const addGroup = () => {
    if (selected.length < 2) return;
    onChange([...groups, selected]);
    setSelected([]);
  };

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {description}
      </ThemedText>

      {groups.map((group, index) => {
        const label = group.map(nameOf).join(' + ');
        return (
          <View
            key={`${index}-${group.join('-')}`}
            style={[styles.group, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={styles.groupLabel} accessibilityLabel={label}>
              <InlinePlayerNames
                names={group.map((id) => ({ name: nameOf(id), color: colors[id] }))}
                separator=" + "
              />
            </ThemedText>
            <IconButton
              icon="✕"
              tone="danger"
              accessibilityLabel={`Remover grupo ${label}`}
              onPress={() => onChange(groups.filter((_, i) => i !== index))}
            />
          </View>
        );
      })}

      <View style={styles.chips} accessibilityLabel={`Escolher jogadores para ${title}`}>
        {players.map((player) => {
          const isSelected = selected.includes(player.id);
          return (
            <Pressable
              key={player.id}
              accessibilityRole="checkbox"
              aria-checked={isSelected}
              accessibilityLabel={`${title}: ${player.name}`}
              onPress={() => toggle(player.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: isSelected ? theme.accent : theme.backgroundSelected,
                },
              ]}>
              <PlayerColorMark
                color={colors[player.id]}
                dot
                outline={isSelected ? theme.onAccent : undefined}
              />
              <ThemedText style={{ color: isSelected ? theme.onAccent : theme.text }}>
                {player.name}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton
        icon={ACTION_ICONS.criar}
        label="Adicionar grupo"
        size="medium"
        variant="secondary"
        disabled={selected.length < 2}
        onPress={addGroup}
        accessibilityLabel={`Adicionar grupo em ${title}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.field,
  },
  groupLabel: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
