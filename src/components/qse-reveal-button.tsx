import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet } from 'react-native';

import { HoldToReveal } from '@/components/hold-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** O que aparece no lugar do personagem de outro jogador enquanto ninguém segura o botão. */
export const PERSONAGEM_OCULTO = '•••';

/** QSE-07.6: com cada um no próprio celular, os personagens dos outros só aparecem ao segurar. */
export function QseRevealButton({
  visible,
  onChange,
}: {
  visible: boolean;
  onChange: (visible: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <HoldToReveal
      visible={visible}
      onChange={onChange}
      hiddenLabel="Segure para ver os personagens"
      visibleLabel="Esconder os personagens"
      style={[styles.button, { backgroundColor: theme.accentSoft }]}
      contentStyle={styles.content}>
      <MaterialCommunityIcons
        name="eye-outline"
        size={30}
        color={theme.onAccentSoft}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      />
      <ThemedText type="subtitle" style={[styles.label, { color: theme.onAccentSoft }]}>
        {visible ? 'Solte para esconder' : 'Segure para ver os personagens'}
      </ThemedText>
    </HoldToReveal>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 88,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  label: {
    flexShrink: 1,
    fontSize: 22,
    lineHeight: 28,
  },
});
