import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SecretCard, SecretText } from '@/components/secret-card';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useShortScreen } from '@/hooks/use-short-screen';
import { useTheme } from '@/hooks/use-theme';

type Role = {
  /** `null`: é o impostor. */
  word: string | null;
  /** Dica do impostor, se ele a recebe (IMP-01.3). */
  hint?: string | null;
};

const NO_HINT_TEXT = 'Sem dica. Ouça a turma e faça cara de quem sabe.';

/** O cartão do papel (IMP-02.2): segurar mostra a palavra ou "Você é o impostor". */
export function SecretRoleCard({ word, hint, onSeen }: Role & { onSeen: () => void }) {
  const theme = useTheme();
  const { short } = useShortScreen();
  const [visible, setVisible] = useState(false);

  return (
    <SecretCard
      visible={visible}
      onChange={(next) => {
        setVisible(next);
        if (next) onSeen();
      }}
      prompt="Segure para ver o seu papel"
      note="Só você olha. Soltou, sumiu."
      visibleLabel={
        word !== null
          ? `Palavra secreta: ${word}`
          : `Você é o impostor. ${hint ? `Dica: ${hint}` : NO_HINT_TEXT}`
      }>
      {word !== null ? (
        <>
          <ThemedText themeColor="textSecondary">A palavra secreta é</ThemedText>
          <SecretText>{word}</SecretText>
        </>
      ) : (
        <>
          <SecretText style={{ color: theme.danger }}>Você é o impostor</SecretText>
          {hint ? (
            <>
              <ThemedText themeColor="textSecondary">Dica</ThemedText>
              <ThemedText type="subtitle" style={[styles.center, short && styles.hintShort]}>
                {hint}
              </ThemedText>
            </>
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {NO_HINT_TEXT}
            </ThemedText>
          )}
        </>
      )}
    </SecretCard>
  );
}

/** Deslizar confirma que viu o papel, e só depois de olhar (IMP-02.2, IMP-02.4). */
export function SecretRoleConfirm({
  seen,
  swipeLabel,
  warning = 'Guarde na memória. Depois de deslizar, não dá para rever.',
  onConfirm,
}: {
  seen: boolean;
  swipeLabel: string;
  /** O que muda depois de deslizar. */
  warning?: string;
  onConfirm: () => void;
}) {
  const { low } = useShortScreen();
  return (
    <View style={[styles.confirm, low && styles.confirmLow]}>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={[styles.center, low && styles.warningLow]}>
        {warning}
      </ThemedText>
      <View style={low && styles.swipeLow}>
        <SwipeToReveal
          label={swipeLabel}
          actionLabel="Confirmar"
          hint="Arraste até o fim depois de ver o seu papel"
          disabled={!seen}
          onReveal={onConfirm}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  hintShort: {
    fontSize: 24,
    lineHeight: 32,
  },
  confirm: {
    width: '100%',
    gap: Spacing.two,
  },
  confirmLow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  warningLow: {
    flex: 2,
  },
  swipeLow: {
    flex: 3,
  },
});
