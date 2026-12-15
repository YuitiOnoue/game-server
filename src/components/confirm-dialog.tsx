import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PrimaryButton, type ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  titleContent?: ReactNode;
  /** Formulário opcional. Com campos, o conteúdo rola acima do teclado. */
  children?: ReactNode;
  confirmDisabled?: boolean;
  message?: string;
  confirmLabel: string;
  /** `null` esconde o botão de cancelar (diálogo apenas informativo). */
  cancelLabel?: string | null;
  /** `danger` destaca ações irreversíveis (ex.: excluir); `warning`, as que zeram algo (RNF-11). */
  tone?: 'default' | 'danger' | 'warning';
  /**
   * Segunda ação, entre a confirmação e o cancelar. `variant` padrão `secondary`;
   * a segunda ação de um diálogo de encerrar usa `warning` (ex.: "Encerrar sem vencedor").
   */
  secondaryAction?: {
    label: string;
    icon?: ButtonIconName;
    variant?: 'secondary' | 'warning';
    onPress: () => void;
  };
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Diálogo de confirmação. Usado no lugar do Alert, que não exibe botões na web.
 */
export function ConfirmDialog({
  visible,
  title,
  titleContent,
  message,
  children,
  confirmDisabled,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'default',
  secondaryAction,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const content = (
    <>
      <ThemedText type="subtitle" style={styles.title}>
        {titleContent ?? title}
      </ThemedText>
      {message ? <ThemedText themeColor="textSecondary">{message}</ThemedText> : null}
      {children}
      <View style={styles.actions}>
        <PrimaryButton
          label={confirmLabel}
          size="medium"
          variant={tone === 'warning' ? 'warning' : 'primary'}
          disabled={confirmDisabled}
          onPress={onConfirm}
          style={tone === 'danger' ? { backgroundColor: theme.danger } : undefined}
        />
        {secondaryAction && (
          <PrimaryButton
            label={secondaryAction.label}
            icon={secondaryAction.icon}
            size="medium"
            variant={secondaryAction.variant ?? 'secondary'}
            onPress={secondaryAction.onPress}
          />
        )}
        {cancelLabel !== null && (
          <PrimaryButton label={cancelLabel} size="medium" variant="secondary" onPress={onCancel} />
        )}
      </View>
    </>
  );
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        enabled={!!children}
        behavior="padding"
        style={[styles.container, children ? styles.compact : null]}>
        {/* Fundo escurecido: tocar fora do diálogo cancela. Fica atrás do diálogo, não em volta. */}
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onCancel}
          accessibilityLabel="Fechar diálogo"
          accessibilityRole="button"
        />
        <View
          style={[
            styles.dialog,
            children ? styles.form : null,
            { backgroundColor: theme.background },
          ]}
          accessibilityRole="alert"
          accessibilityLabel={title}>
          {children ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
              {content}
            </ScrollView>
          ) : (
            content
          )}
        </View>
      </KeyboardAvoidingView>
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
  compact: { padding: Spacing.three },
  form: { padding: Spacing.three, flexShrink: 1 },
  content: { gap: Spacing.three },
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
