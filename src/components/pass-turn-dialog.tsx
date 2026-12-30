import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type PassChoice = { hit?: boolean; closeRound: boolean };

type PassTurnDialogProps = {
  visible: boolean;
  /** Quem pontua com o acerto, ex.: "Time 2". Null = não pergunta se acertou. */
  scorer: string | null;
  scorerColor?: string;
  points: number;
  /** Texto de quem tinha a vez e de quem recebe, para o subtítulo. */
  holder: string;
  next: string;
  holderColor?: string;
  nextColor?: string;
  /** Última vez da rodada (RF-03.10): oferece fechar a rodada. */
  roundToClose: number | null;
  onChoose: (choice: PassChoice) => void;
  onCancel: () => void;
};

/**
 * Pergunta ao passar a vez: "Time 2 acertou?" (RF-05.12) e, na última vez da rodada,
 * a caixa "Fechar a rodada N", já marcada (RF-03.10). Sem a pergunta do acerto, só
 * oferece fechar a rodada.
 */
export function PassTurnDialog(props: PassTurnDialogProps) {
  // Monta de novo a cada vez que abre, para a caixa voltar marcada.
  if (!props.visible) return null;
  return <DialogBody {...props} />;
}

function DialogBody({
  scorer,
  scorerColor,
  points,
  holder,
  next,
  holderColor,
  nextColor,
  roundToClose,
  onChoose,
  onCancel,
}: PassTurnDialogProps) {
  const theme = useTheme();
  const [closeRound, setCloseRound] = useState(true);
  const last = roundToClose !== null;
  const nextText = next ? (
    <>
      {' '}
      Depois, a vez passa para <InlinePlayerName name={next} color={nextColor} />.
    </>
  ) : null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalContainer}>
        <View style={[styles.dialog, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText
            type="subtitle"
            accessibilityLabel={scorer !== null ? `${scorer} acertou?` : undefined}>
            {scorer !== null ? (
              <>
                <InlinePlayerName name={scorer} color={scorerColor} /> acertou?
              </>
            ) : (
              `Todos já jogaram na rodada ${roundToClose}`
            )}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {last && scorer !== null ? (
              'Todos já jogaram nesta rodada.'
            ) : scorer !== null ? (
              <>
                Vez de <InlinePlayerName name={holder} color={holderColor} />.{nextText}
              </>
            ) : (
              <>Você pode fechar a rodada agora ou continuar nela.{nextText}</>
            )}
          </ThemedText>
          {last && scorer !== null && (
            <CheckboxRow
              label={`Fechar a rodada ${roundToClose}`}
              checked={closeRound}
              onChange={setCloseRound}
            />
          )}
          {scorer !== null ? (
            <>
              <PrimaryButton
                label={`Acertou (+${points} ${points === 1 ? 'ponto' : 'pontos'})`}
                icon="check-circle-outline"
                size="medium"
                onPress={() => onChoose({ hit: true, closeRound: last && closeRound })}
              />
              <PrimaryButton
                label="Não acertou"
                icon="close-circle-outline"
                variant="warning"
                size="medium"
                onPress={() => onChoose({ hit: false, closeRound: last && closeRound })}
              />
            </>
          ) : (
            <>
              <PrimaryButton
                label="Fechar rodada e passar"
                icon="check-circle-outline"
                size="medium"
                onPress={() => onChoose({ closeRound: true })}
              />
              <PrimaryButton
                label="Só passar a vez"
                icon="arrow-right-circle-outline"
                variant="secondary"
                size="medium"
                onPress={() => onChoose({ closeRound: false })}
              />
            </>
          )}
          <PrimaryButton
            label="Cancelar"
            icon={ACTION_ICONS.cancelar}
            variant="secondary"
            size="medium"
            onPress={onCancel}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.panel,
    padding: Spacing.four,
    gap: Spacing.three,
  },
});
