import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HoldToReveal } from '@/components/hold-to-reveal';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** O que aparece no lugar do personagem de outro jogador enquanto ninguém segura a linha. */
const PERSONAGEM_OCULTO = '•••';

/**
 * Cada personagem aparece sozinho, enquanto alguém segura a linha dele: num celular só (QSE-04.9),
 * onde um botão para todos mostraria também o de quem segura, e na lista da sala (QSE-07.12).
 */
export function QseHoldRow({
  name,
  color,
  character,
  onTurn = false,
}: {
  name: string;
  color: string | undefined;
  character: string;
  /** Marca a linha de quem está na vez. */
  onTurn?: boolean;
}) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <HoldToReveal
      visible={visible}
      onChange={setVisible}
      hiddenLabel={`Segure para ver o personagem de ${name}`}
      visibleLabel={`${name}: ${character}`}
      style={[
        styles.row,
        { backgroundColor: visible ? theme.backgroundElement : theme.accentSoft },
        onTurn && [styles.rowOnTurn, { borderColor: theme.accent }],
      ]}
      contentStyle={styles.rowContent}>
      <PlayerColorMark color={color} />
      <View style={styles.rowName}>
        <ThemedText style={{ color: visible ? theme.text : theme.onAccentSoft }}>{name}</ThemedText>
        {onTurn && (
          <ThemedText type="small" style={{ color: visible ? theme.text : theme.onAccentSoft }}>
            Na vez
          </ThemedText>
        )}
      </View>
      <ThemedText
        type="smallBold"
        style={[styles.rowCharacter, { color: visible ? theme.text : theme.onAccentSoft }]}>
        {visible ? character : PERSONAGEM_OCULTO}
      </ThemedText>
      <MaterialCommunityIcons
        name="eye-outline"
        size={24}
        color={visible ? theme.text : theme.onAccentSoft}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      />
    </HoldToReveal>
  );
}

/** QSE-07.8: abre e fecha a lista dos outros jogadores. */
export function QseOthersToggle({
  open,
  onChange,
}: {
  open: boolean;
  onChange: (open: boolean) => void;
}) {
  return (
    <PrimaryButton
      label={open ? 'Esconder outros jogadores' : 'Exibir outros jogadores'}
      icon={open ? 'chevron-up' : 'chevron-down'}
      variant="secondary"
      size="medium"
      aria-expanded={open}
      onPress={() => onChange(!open)}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    justifyContent: 'center',
  },
  rowOnTurn: {
    borderWidth: 2,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowName: {
    flexShrink: 1,
  },
  rowCharacter: {
    flex: 1,
    textAlign: 'right',
  },
});
