import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HoldToReveal } from '@/components/hold-to-reveal';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { coveredColors, useSecretSeen } from '@/hooks/use-secret-seen';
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
  const label = `${name}: ${character}`;
  const seen = useSecretSeen(visible, label, `qse:${name}`);
  const covered = coveredColors(theme, seen);
  const textColor = visible ? theme.text : covered.color;
  // Sobre o azul, a ficha da cor do jogador ganha um contorno claro.
  const fresh = !visible && !seen;
  return (
    <HoldToReveal
      visible={visible}
      onChange={setVisible}
      hiddenLabel={`Segure para ver o personagem de ${name}`}
      visibleLabel={label}
      style={[
        styles.row,
        { backgroundColor: visible ? theme.backgroundElement : covered.backgroundColor },
        onTurn && [styles.rowOnTurn, { borderColor: fresh ? theme.text : theme.accent }],
      ]}
      contentStyle={styles.rowContent}>
      <View style={[styles.mark, fresh && { backgroundColor: covered.color }]}>
        <PlayerColorMark color={color} />
      </View>
      <View style={styles.rowName}>
        <ThemedText style={{ color: textColor }}>{name}</ThemedText>
        {onTurn && (
          <ThemedText type="small" style={{ color: textColor }}>
            Na vez
          </ThemedText>
        )}
      </View>
      <ThemedText type="smallBold" style={[styles.rowCharacter, { color: textColor }]}>
        {visible ? character : PERSONAGEM_OCULTO}
      </ThemedText>
      <MaterialCommunityIcons
        name="eye-outline"
        size={24}
        color={textColor}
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
    borderRadius: Radius.small,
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
  mark: {
    padding: Spacing.half,
    borderRadius: Radius.pill,
  },
  rowName: {
    flexShrink: 1,
  },
  rowCharacter: {
    flex: 1,
    textAlign: 'right',
  },
});
