import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { SecretCard } from '@/components/secret-card';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

/**
 * Papel de um jogador no Impostor (IMP-02.2), no celular do host ou no do convidado (IMP-10.1):
 * segurar mostra a palavra ou "Você é o impostor"; deslizar confirma, e só depois de olhar.
 */
export function SecretRole({
  word,
  hint,
  swipeLabel,
  warning = 'Memorize: depois de deslizar, não dá para ver de novo.',
  onConfirm,
}: {
  /** `null`: é o impostor. */
  word: string | null;
  /** Dica do impostor, se ele a recebe (IMP-01.3). */
  hint?: string | null;
  swipeLabel: string;
  /** O que muda depois de deslizar. */
  warning?: string;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);

  return (
    <>
      <SecretCard
        visible={visible}
        onChange={(next) => {
          setVisible(next);
          if (next) setSeen(true);
        }}
        prompt="Segure para ver o seu papel"
        note="Ele some quando você solta. Só você olha."
        visibleLabel={
          word !== null
            ? `Palavra secreta: ${word}`
            : `Você é o impostor. ${hint ? `Dica: ${hint}` : 'Sem dica nesta partida.'}`
        }>
        {word !== null ? (
          <>
            <ThemedText themeColor="textSecondary">A palavra secreta é</ThemedText>
            <ThemedText type="title" style={styles.center}>
              {word}
            </ThemedText>
          </>
        ) : (
          <>
            <ThemedText type="title" style={[styles.center, { color: theme.danger }]}>
              Você é o impostor
            </ThemedText>
            {hint ? (
              <>
                <ThemedText themeColor="textSecondary">Dica</ThemedText>
                <ThemedText type="subtitle" style={styles.center}>
                  {hint}
                </ThemedText>
              </>
            ) : (
              <ThemedText themeColor="textSecondary" style={styles.center}>
                Sem dica nesta partida. Ouça os outros e disfarce.
              </ThemedText>
            )}
          </>
        )}
      </SecretCard>
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {warning}
      </ThemedText>
      <SwipeToReveal
        label={swipeLabel}
        actionLabel="Confirmar"
        hint="Arraste até o fim depois de ver o seu papel"
        disabled={!seen}
        onReveal={onConfirm}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
});
