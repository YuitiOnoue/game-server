import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PrimaryButton, type ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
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
  /** `false` quando a pessoa precisa escolher um dos botões: tocar fora não faz nada. */
  backdropCancels?: boolean;
  /** Ignora os botões, o toque fora e o voltar do Android enquanto for `true`. */
  locked?: boolean;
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
  backdropCancels = true,
  locked = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const cancel = () => {
    if (!locked) onCancel();
  };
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
          disabled={confirmDisabled || locked}
          onPress={onConfirm}
          style={tone === 'danger' ? { backgroundColor: theme.danger } : undefined}
        />
        {secondaryAction && (
          <PrimaryButton
            label={secondaryAction.label}
            icon={secondaryAction.icon}
            size="medium"
            variant={secondaryAction.variant ?? 'secondary'}
            disabled={locked}
            onPress={secondaryAction.onPress}
          />
        )}
        {cancelLabel !== null && (
          <PrimaryButton
            label={cancelLabel}
            size="medium"
            variant="secondary"
            disabled={locked}
            onPress={cancel}
          />
        )}
      </View>
    </>
  );
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cancel}>
      <KeyboardAvoidingView
        enabled={!!children}
        behavior="padding"
        style={[styles.container, children ? styles.compact : null]}>
        {/* Fundo escurecido: tocar fora do diálogo cancela. Fica atrás do diálogo, não em volta. */}
        {backdropCancels ? (
          <Pressable
            style={[StyleSheet.absoluteFill, styles.backdrop]}
            onPress={cancel}
            accessibilityLabel="Fechar diálogo"
            accessibilityRole="button"
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.backdrop]} />
        )}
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
    borderRadius: Radius.panel,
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
