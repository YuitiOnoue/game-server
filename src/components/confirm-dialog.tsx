import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { PrimaryButton, type ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  /** Sem texto, o diálogo mostra só o título e os botões. */
  message?: string;
  confirmLabel: string;
  /** `null` esconde o botão de cancelar (diálogo apenas informativo). */
  cancelLabel?: string | null;
  /** `danger` destaca ações irreversíveis (ex.: excluir); `warning`, as que zeram algo (RNF-11). */
  tone?: 'default' | 'danger' | 'warning';
  /** Segunda ação, entre a confirmação e o cancelar (ex.: "Encerrar sem vencedor"). */
  secondaryAction?: { label: string; icon?: ButtonIconName; onPress: () => void };
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Diálogo de confirmação. Usado no lugar do Alert, que não exibe botões na web.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'default',
  secondaryAction,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.container}>
        {/* Fundo escurecido: tocar fora do diálogo cancela. Fica atrás do diálogo, não em volta. */}
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onCancel}
          accessibilityLabel="Fechar diálogo"
          accessibilityRole="button"
        />
        <View
          style={[styles.dialog, { backgroundColor: theme.background }]}
          accessibilityRole="alert"
          accessibilityLabel={title}>
          <ThemedText type="subtitle" style={styles.title}>
            {title}
          </ThemedText>
          {message ? <ThemedText themeColor="textSecondary">{message}</ThemedText> : null}
          <View style={styles.actions}>
            <PrimaryButton
              label={confirmLabel}
              size="medium"
              variant={tone === 'warning' ? 'warning' : 'primary'}
              onPress={onConfirm}
              style={tone === 'danger' ? { backgroundColor: theme.danger } : undefined}
            />
            {secondaryAction && (
              <PrimaryButton
                label={secondaryAction.label}
                icon={secondaryAction.icon}
                size="medium"
                variant="secondary"
                onPress={secondaryAction.onPress}
              />
            )}
            {cancelLabel !== null && (
              <PrimaryButton
                label={cancelLabel}
                size="medium"
                variant="secondary"
                onPress={onCancel}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  actions: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
