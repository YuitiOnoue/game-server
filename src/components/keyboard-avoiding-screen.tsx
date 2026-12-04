import { useHeaderHeight } from 'expo-router/react-navigation';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

/**
 * Mantém campos e rodapé visíveis acima do teclado.
 *
 * O Android é edge-to-edge: a janela não encolhe quando o teclado abre, então o
 * `behavior` precisa valer nas duas plataformas. O deslocamento é a altura do
 * cabeçalho da navegação, que fica acima desta view.
 */
export function KeyboardAvoidingScreen({ children }: { children: ReactNode }) {
  const headerHeight = useHeaderHeight();
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
