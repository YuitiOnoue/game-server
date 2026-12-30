import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import { StyleSheet, type TextProps } from 'react-native';

import { HoldToReveal } from '@/components/hold-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { coveredColors, useSecretSeen } from '@/hooks/use-secret-seen';
import { useShortScreen } from '@/hooks/use-short-screen';
import { useTheme } from '@/hooks/use-theme';

/**
 * Cartão com um segredo do passa e repassa (IMP-02.2, QSE-03.1, RF-07.3, RF-08.8): cobre a área toda e
 * só mostra `children` enquanto o dedo segura. Para seguir em frente, use `SwipeToReveal`. Encolhe
 * em tela baixa; o segredo em destaque usa `SecretText`, que encolhe junto. Coberto, fica azul até
 * o segredo ser visto e cinza depois (RNF-11).
 */
export function SecretCard({
  visible,
  onChange,
  prompt,
  note,
  visibleLabel,
  slot,
  alreadySeen = false,
  children,
}: {
  visible: boolean;
  onChange: (visible: boolean) => void;
  /** Texto do cartão coberto, ex.: "Segure para ver a palavra". */
  prompt: string;
  /** Linha menor abaixo dele: quem pode olhar. */
  note: string;
  /**
   * O segredo por extenso, para o leitor de tela: este rótulo cobre o texto do cartão. Também diz
   * se o segredo trocou.
   */
  visibleLabel: string;
  /** Lembra o segredo visto mesmo se o cartão sair da tela e voltar (`useSecretSeen`). */
  slot?: string;
  /** O jogo já sabe que a pessoa viu este segredo. */
  alreadySeen?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const { short, low } = useShortScreen();
  const seen = useSecretSeen(visible, visibleLabel, slot);
  const covered = coveredColors(theme, seen || alreadySeen);
  return (
    <HoldToReveal
      visible={visible}
      onChange={onChange}
      hiddenLabel={prompt}
      visibleLabel={visibleLabel}
      style={[
        styles.card,
        short && styles.cardShort,
        low && styles.cardLow,
        { backgroundColor: visible ? theme.backgroundElement : covered.backgroundColor },
      ]}
      contentStyle={[styles.content, visible && !short ? styles.open : styles.covered]}>
      {visible ? (
        children
      ) : (
        <>
          {!low && (
            <MaterialCommunityIcons
              name="eye-outline"
              size={short ? 32 : 48}
              color={covered.color}
              aria-hidden
              importantForAccessibility="no-hide-descendants"
            />
          )}
          <ThemedText
            type="subtitle"
            style={[styles.center, short && styles.smallText, { color: covered.color }]}>
            {prompt}
          </ThemedText>
          <ThemedText style={[styles.center, { color: covered.color }]}>{note}</ThemedText>
        </>
      )}
    </HoldToReveal>
  );
}

/** O segredo em destaque dentro do cartão, no maior tamanho que cabe na tela. */
export function SecretText({ style, ...props }: TextProps) {
  const { short, low } = useShortScreen();
  return (
    <ThemedText
      type={short ? 'subtitle' : 'title'}
      style={[styles.center, low && styles.smallText, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    minHeight: 256,
    padding: Spacing.four,
    borderRadius: Radius.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardShort: {
    minHeight: 176,
    padding: Spacing.three,
  },
  cardLow: {
    minHeight: 128,
    padding: Spacing.two,
  },
  smallText: {
    fontSize: 24,
    lineHeight: 32,
  },
  content: {
    alignItems: 'center',
  },
  open: {
    gap: Spacing.three,
  },
  covered: {
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
