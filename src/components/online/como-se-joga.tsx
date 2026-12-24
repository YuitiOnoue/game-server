import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { GAME_GUIDES, gameSummary, type GuidedGame } from '@/domain/game-guides';
import { useTheme } from '@/hooks/use-theme';

/** RF-14.17: o jogo que o host escolheu, enquanto ele não começa. */
export function JogoEscolhido({ jogo }: { jogo: GuidedGame }) {
  const theme = useTheme();
  return (
    <View
      style={[styles.cartao, { backgroundColor: theme.backgroundElement }]}
      accessibilityLiveRegion="polite">
      <ThemedText type="small" themeColor="textSecondary">
        Próximo jogo
      </ThemedText>
      <ThemedText type="subtitle" accessibilityRole="header">
        {GAME_GUIDES[jogo].name}
      </ThemedText>
      <ThemedText>{gameSummary(jogo)}</ThemedText>
    </View>
  );
}

/**
 * RF-14.17: com o jogo começado, o nome dele fica no topo, e o resumo, recolhido. `children` é o dono
 * do aparelho, na mesma linha, para o conteúdo do jogo não descer. Use com `key` do jogo.
 */
export function ComoSeJoga({ jogo, children }: { jogo: GuidedGame; children: ReactNode }) {
  const theme = useTheme();
  const [aberto, setAberto] = useState(false);
  const { name } = GAME_GUIDES[jogo];
  return (
    <>
      <View style={styles.linha}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}. Como se joga`}
          aria-expanded={aberto}
          onPress={() => setAberto(!aberto)}
          style={({ pressed }) => [styles.botao, pressed && styles.apertado]}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {name}
          </ThemedText>
          <View style={styles.abrir}>
            <ThemedText type="small" themeColor="onAccentSoft">
              Como se joga
            </ThemedText>
            <MaterialCommunityIcons
              name={aberto ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={theme.onAccentSoft}
            />
          </View>
        </Pressable>
        <View style={styles.dono}>{children}</View>
      </View>
      {aberto && (
        <View style={[styles.cartao, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText>{gameSummary(jogo)}</ThemedText>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  cartao: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  // Encosta no topo, como o nome do dono, para o jogo descer o mínimo.
  linha: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    marginTop: -Spacing.two,
    marginBottom: -Spacing.two,
  },
  botao: {
    minHeight: 48,
    flexShrink: 1,
  },
  apertado: {
    opacity: 0.7,
  },
  abrir: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // O nome do dono já sobe e desce sozinho; aqui, quem encosta no topo é a linha.
  dono: {
    flex: 1,
    paddingTop: Spacing.two,
  },
});
