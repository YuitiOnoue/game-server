import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { PassPhone } from '@/components/pass-phone';
import { ScreenFooter } from '@/components/screen-footer';
import { ScreenContent, Spacing } from '@/constants/theme';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';

/**
 * Escrever em segredo no passa e repassa (IMP-03.1, QSE-02, RF-08.8): "Passe o celular",
 * deslizar e só então os campos. Minimizar o app ou sair da tela volta para "Passe o celular"
 * (IMP-09.1); o texto digitado é de quem usa o componente e não se perde.
 */
export function SecretEntry({
  open,
  onOpenChange,
  pass,
  header,
  notice,
  passFooter,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pass: Omit<ComponentProps<typeof PassPhone>, 'onReveal'>;
  /** Cabeçalho da tela enquanto os campos estão escondidos. */
  header?: ReactNode;
  /** Aviso acima do "Passe o celular". */
  notice?: ReactNode;
  /** Rodapé enquanto os campos estão escondidos. */
  passFooter?: ReactNode;
  /** Rodapé com os campos à mostra: salvar fica aqui. */
  footer: ReactNode;
  /** Os campos. */
  children: ReactNode;
}) {
  const bottomInset = useBottomInsetPadding();
  useHideSecret(() => onOpenChange(false));

  if (!open) {
    return (
      <>
        {header}
        <ScrollView contentContainerStyle={[styles.pass, !passFooter && bottomInset]}>
          {notice && <View style={styles.notice}>{notice}</View>}
          <PassPhone {...pass} onReveal={() => onOpenChange(true)} />
        </ScrollView>
        {passFooter && <ScreenFooter>{passFooter}</ScreenFooter>}
      </>
    );
  }

  return (
    <KeyboardAvoidingScreen>
      <ScrollView contentContainerStyle={styles.fields} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <ScreenFooter>{footer}</ScreenFooter>
    </KeyboardAvoidingScreen>
  );
}

const styles = StyleSheet.create({
  pass: {
    flexGrow: 1,
  },
  notice: {
    ...ScreenContent,
    paddingBottom: 0,
  },
  fields: {
    ...ScreenContent,
    gap: Spacing.three,
  },
});
