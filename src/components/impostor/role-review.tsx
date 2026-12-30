import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { HoldToReveal } from '@/components/hold-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { coveredColors } from '@/hooks/use-secret-seen';
import { useTheme } from '@/hooks/use-theme';

/**
 * IMP-10.9: rever o próprio papel durante a rodada, no próprio celular. Coberto, é igual para
 * inocente e impostor. Só aparece para quem já viu o papel na distribuição, então fica na cor de
 * segredo já visto (RNF-11).
 */
export function RoleReview({ word, hint }: { word: string | null; hint: string | null }) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  const covered = coveredColors(theme, true);
  const secondLine = word ?? (hint ? `Dica: ${hint}` : 'Sem dica nesta partida');
  return (
    <HoldToReveal
      visible={visible}
      onChange={setVisible}
      hiddenLabel="Segure para rever o seu papel"
      visibleLabel={word !== null ? `Palavra secreta: ${word}` : `Você é o impostor. ${secondLine}`}
      style={[
        styles.button,
        visible
          ? { backgroundColor: theme.backgroundElement, borderColor: theme.accent }
          : { backgroundColor: covered.backgroundColor, borderColor: covered.backgroundColor },
      ]}
      contentStyle={visible ? styles.open : styles.covered}>
      {visible ? (
        <>
          <ThemedText themeColor="textSecondary">
            {word !== null ? 'A palavra secreta é' : 'Você é o impostor'}
          </ThemedText>
          <ThemedText type="subtitle" style={styles.label}>
            {secondLine}
          </ThemedText>
        </>
      ) : (
        <>
          <MaterialCommunityIcons
            name="eye-outline"
            size={30}
            color={covered.color}
            aria-hidden
            importantForAccessibility="no-hide-descendants"
          />
          <ThemedText type="subtitle" style={[styles.label, { color: covered.color }]}>
            Segure para rever o seu papel
          </ThemedText>
        </>
      )}
    </HoldToReveal>
  );
}

const styles = StyleSheet.create({
  // A altura não muda ao segurar, para o resto da tela não pular.
  button: {
    minHeight: 96,
    borderRadius: Radius.button,
    borderWidth: 2,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    justifyContent: 'center',
  },
  covered: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  open: {
    alignItems: 'center',
  },
  label: {
    flexShrink: 1,
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
});
